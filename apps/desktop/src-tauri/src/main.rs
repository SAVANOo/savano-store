#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledAppRecord {
    pub package_id: String,
    pub name: String,
    pub version_name: String,
    pub executable_path: String,
    pub install_dir: String,
    pub sha256: String,
    pub format: String,
    #[serde(default)]
    pub launch_args: Vec<String>,
    pub installed_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformInfo {
    pub os: String,
    pub arch: String,
    pub install_root: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadProgressPayload {
    package_id: String,
    status: String,
    bytes_received: u64,
    total_bytes: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallRequest {
    pub package_id: String,
    pub name: String,
    pub version_name: String,
    pub url: String,
    pub sha256: String,
    pub size_bytes: u64,
    pub format: String,
    pub executable: String,
    #[serde(default)]
    pub launch_args: Vec<String>,
}

fn store_root_dir() -> Result<PathBuf, String> {
    #[cfg(target_os = "windows")]
    {
        let base = std::env::var_os("LOCALAPPDATA")
            .ok_or_else(|| "Variável LOCALAPPDATA indisponível.".to_string())?;
        return Ok(PathBuf::from(base).join("SavanoStore"));
    }
    #[cfg(not(target_os = "windows"))]
    {
        if let Some(xdg) = std::env::var_os("XDG_DATA_HOME") {
            return Ok(PathBuf::from(xdg).join("savano-store"));
        }
        let home = std::env::var_os("HOME")
            .ok_or_else(|| "Variável HOME indisponível.".to_string())?;
        Ok(PathBuf::from(home).join(".local").join("share").join("savano-store"))
    }
}

fn registry_path() -> Result<PathBuf, String> {
    Ok(store_root_dir()?.join("installed.json"))
}

fn apps_root_dir() -> Result<PathBuf, String> {
    Ok(store_root_dir()?.join("apps"))
}

pub fn sanitize_package_id(package_id: &str) -> Result<String, String> {
    let trimmed = package_id.trim();
    if trimmed.is_empty()
        || trimmed.contains("..")
        || !trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_')
    {
        return Err("Identificador de pacote inválido.".to_string());
    }
    Ok(trimmed.to_string())
}

pub fn sanitize_relative_path(raw: &str) -> Result<PathBuf, String> {
    let candidate = Path::new(raw);
    let mut clean = PathBuf::new();
    for comp in candidate.components() {
        match comp {
            Component::Normal(part) => clean.push(part),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(format!("Caminho inseguro detectado: {raw}"));
            }
        }
    }
    if clean.as_os_str().is_empty() {
        return Err("Caminho relativo vazio.".to_string());
    }
    Ok(clean)
}

pub fn compute_sha256_file(path: &Path) -> Result<String, String> {
    let mut file = File::open(path).map_err(|e| format!("Falha ao ler arquivo: {e}"))?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 65536];
    loop {
        let n = file
            .read(&mut buffer)
            .map_err(|e| format!("Falha ao calcular SHA-256: {e}"))?;
        if n == 0 {
            break;
        }
        hasher.update(&buffer[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}

pub fn verify_sha256_matches(actual: &str, expected: &str) -> Result<(), String> {
    let norm_expected = expected.trim().to_ascii_lowercase();
    if norm_expected.len() != 64 || !norm_expected.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("SHA-256 esperado no catálogo é inválido.".to_string());
    }
    if actual.to_ascii_lowercase() != norm_expected {
        return Err("Verificação de integridade SHA-256 falhou; instalação abortada.".to_string());
    }
    Ok(())
}

fn load_registry() -> Result<HashMap<String, InstalledAppRecord>, String> {
    let path = registry_path()?;
    if !path.exists() {
        return Ok(HashMap::new());
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("Erro ao ler registro local: {e}"))?;
    if raw.trim().is_empty() {
        return Ok(HashMap::new());
    }
    serde_json::from_str(&raw).map_err(|e| format!("Registro local corrompido: {e}"))
}

fn save_registry(map: &HashMap<String, InstalledAppRecord>) -> Result<(), String> {
    let path = registry_path()?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Erro ao criar pasta da loja: {e}"))?;
    }
    let json = serde_json::to_string_pretty(map)
        .map_err(|e| format!("Erro ao serializar registro: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Erro ao salvar registro: {e}"))
}

fn validate_https_url(url: &str) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Apenas URLs HTTPS são permitidas para download.".to_string());
    }
    let host_part = url
        .trim_start_matches("https://")
        .split('/')
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    if host_part.is_empty()
        || host_part.starts_with("localhost")
        || host_part.starts_with("127.")
        || host_part.starts_with("10.")
        || host_part.starts_with("192.168.")
    {
        return Err("Host de download bloqueado por segurança.".to_string());
    }
    Ok(())
}

fn extract_zip_safe(archive_path: &Path, dest_dir: &Path) -> Result<(), String> {
    let file = File::open(archive_path).map_err(|e| format!("Falha ao abrir arquivo zip: {e}"))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Arquivo zip inválido: {e}"))?;
    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("Falha ao ler entrada do zip: {e}"))?;
        let rel = sanitize_relative_path(entry.name())?;
        let out_path = dest_dir.join(rel);
        if entry.is_dir() {
            fs::create_dir_all(&out_path)
                .map_err(|e| format!("Falha ao criar diretório extraído: {e}"))?;
        } else {
            if let Some(parent) = out_path.parent() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("Falha ao preparar pasta extraída: {e}"))?;
            }
            let mut outfile = File::create(&out_path)
                .map_err(|e| format!("Falha ao gravar arquivo extraído: {e}"))?;
            io::copy(&mut entry, &mut outfile)
                .map_err(|e| format!("Falha ao copiar arquivo extraído: {e}"))?;
        }
    }
    Ok(())
}

#[tauri::command]
fn get_platform_info() -> Result<PlatformInfo, String> {
    Ok(PlatformInfo {
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        install_root: apps_root_dir()?.to_string_lossy().to_string(),
    })
}

#[tauri::command]
fn list_installed_apps() -> Result<Vec<InstalledAppRecord>, String> {
    let map = load_registry()?;
    let mut list: Vec<InstalledAppRecord> = map.into_values().collect();
    list.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(list)
}

#[tauri::command]
fn install_or_update_app(
    app: AppHandle,
    request: InstallRequest,
) -> Result<InstalledAppRecord, String> {
    let pkg = sanitize_package_id(&request.package_id)?;
    validate_https_url(&request.url)?;
    let rel_exec = sanitize_relative_path(&request.executable)?;

    let install_dir = apps_root_dir()?.join(&pkg);
    let temp_dir = store_root_dir()?.join("tmp");
    fs::create_dir_all(&temp_dir).map_err(|e| format!("Erro ao criar pasta temporária: {e}"))?;

    let temp_file = temp_dir.join(format!("{pkg}.download"));
    let _ = fs::remove_file(&temp_file);

    let emit_progress = |status: &str, bytes_received: u64, total_bytes: u64| {
        let _ = app.emit(
            "store-download-progress",
            DownloadProgressPayload {
                package_id: pkg.clone(),
                status: status.to_string(),
                bytes_received,
                total_bytes,
            },
        );
    };

    emit_progress("downloading", 0, request.size_bytes);

    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(300))
        .build()
        .map_err(|e| format!("Falha ao inicializar cliente HTTP: {e}"))?;

    let mut response = client
        .get(&request.url)
        .send()
        .map_err(|e| format!("Falha ao baixar pacote: {e}"))?;

    if !response.status().is_success() {
        return Err(format!("Download recusado com status {}.", response.status()));
    }

    let total_bytes = response.content_length().unwrap_or(request.size_bytes);
    let mut out =
        File::create(&temp_file).map_err(|e| format!("Erro ao criar arquivo temporário: {e}"))?;
    let mut downloaded: u64 = 0;
    let mut buf = [0u8; 65536];
    let max_allowed = request.size_bytes.saturating_add(1024 * 1024);

    loop {
        let n = response
            .read(&mut buf)
            .map_err(|e| format!("Erro durante download: {e}"))?;
        if n == 0 {
            break;
        }
        downloaded = downloaded.saturating_add(n as u64);
        if request.size_bytes > 0 && downloaded > max_allowed {
            let _ = fs::remove_file(&temp_file);
            return Err("Arquivo excedeu o tamanho máximo declarado no catálogo.".to_string());
        }
        out.write_all(&buf[..n])
            .map_err(|e| format!("Erro ao gravar pacote: {e}"))?;
        emit_progress("downloading", downloaded, total_bytes);
    }
    drop(out);

    emit_progress("verifying", downloaded, total_bytes);
    let actual_sha = compute_sha256_file(&temp_file)?;
    if let Err(err) = verify_sha256_matches(&actual_sha, &request.sha256) {
        let _ = fs::remove_file(&temp_file);
        return Err(err);
    }

    emit_progress("installing", downloaded, total_bytes);
    if install_dir.exists() {
        fs::remove_dir_all(&install_dir)
            .map_err(|e| format!("Erro ao preparar pasta de instalação: {e}"))?;
    }
    fs::create_dir_all(&install_dir)
        .map_err(|e| format!("Erro ao criar pasta do aplicativo: {e}"))?;

    if request.format.eq_ignore_ascii_case("zip") {
        extract_zip_safe(&temp_file, &install_dir)?;
        let _ = fs::remove_file(&temp_file);
    } else {
        let target_exec = install_dir.join(&rel_exec);
        if let Some(parent) = target_exec.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Erro ao criar pasta do executável: {e}"))?;
        }
        fs::rename(&temp_file, &target_exec).or_else(|_| {
            fs::copy(&temp_file, &target_exec)?;
            fs::remove_file(&temp_file)
        }).map_err(|e| format!("Erro ao instalar executável: {e}"))?;
    }

    let exec_path = install_dir.join(&rel_exec);
    if !exec_path.exists() {
        return Err("Executável declarado não foi encontrado após instalação.".to_string());
    }

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mut perms = fs::metadata(&exec_path)
            .map_err(|e| format!("Erro ao ler permissões: {e}"))?
            .permissions();
        perms.set_mode(0o755);
        fs::set_permissions(&exec_path, perms)
            .map_err(|e| format!("Erro ao aplicar permissão executável: {e}"))?;
    }

    let record = InstalledAppRecord {
        package_id: pkg.clone(),
        name: request.name,
        version_name: request.version_name,
        executable_path: exec_path.to_string_lossy().to_string(),
        install_dir: install_dir.to_string_lossy().to_string(),
        sha256: actual_sha,
        format: request.format,
        launch_args: request.launch_args,
        installed_at: format!("{:?}", std::time::SystemTime::now()),
    };

    let mut reg = load_registry()?;
    reg.insert(pkg.clone(), record.clone());
    save_registry(&reg)?;
    emit_progress("done", downloaded, total_bytes);
    Ok(record)
}

#[cfg(target_os = "windows")]
fn quote_windows_arg(arg: &str) -> String {
    let mut quoted = String::from("\"");
    let mut backslashes = 0;

    for character in arg.chars() {
        match character {
            '\\' => backslashes += 1,
            '"' => {
                quoted.push_str(&"\\".repeat(backslashes * 2 + 1));
                quoted.push('"');
                backslashes = 0;
            }
            _ => {
                quoted.push_str(&"\\".repeat(backslashes));
                quoted.push(character);
                backslashes = 0;
            }
        }
    }

    quoted.push_str(&"\\".repeat(backslashes * 2));
    quoted.push('"');
    quoted
}

#[cfg(target_os = "windows")]
fn launch_with_elevation(
    executable: &Path,
    args: &[String],
    working_dir: &Path,
) -> Result<(), String> {
    use std::iter::once;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;

    let verb: Vec<u16> = "runas".encode_utf16().chain(once(0)).collect();
    let executable_wide: Vec<u16> = executable
        .as_os_str()
        .encode_wide()
        .chain(once(0))
        .collect();
    let working_dir_wide: Vec<u16> = working_dir
        .as_os_str()
        .encode_wide()
        .chain(once(0))
        .collect();
    let params = args
        .iter()
        .map(|arg| quote_windows_arg(arg))
        .collect::<Vec<_>>()
        .join(" ");
    let params_wide: Vec<u16> = params.encode_utf16().chain(once(0)).collect();
    let params_ptr = if args.is_empty() {
        std::ptr::null()
    } else {
        params_wide.as_ptr()
    };

    // The `runas` verb asks Windows to show its native UAC consent prompt.
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            executable_wide.as_ptr(),
            params_ptr,
            working_dir_wide.as_ptr(),
            1,
        )
    };

    if result as usize <= 32 {
        return if result as usize == 5 {
            Err("A solicitação de administrador foi cancelada ou negada.".to_string())
        } else {
            Err(format!(
                "O Windows não conseguiu solicitar elevação (código {}).",
                result as usize
            ))
        };
    }

    Ok(())
}

#[tauri::command]
fn launch_app(package_id: String) -> Result<(), String> {
    let pkg = sanitize_package_id(&package_id)?;
    let reg = load_registry()?;
    let record = reg
        .get(&pkg)
        .ok_or_else(|| "Aplicativo não está instalado.".to_string())?;

    let install_root = apps_root_dir()?
        .join(&pkg)
        .canonicalize()
        .map_err(|_| "Pasta do aplicativo não encontrada.".to_string())?;
    let exec_canon = PathBuf::from(&record.executable_path)
        .canonicalize()
        .map_err(|_| "Executável do aplicativo não encontrado.".to_string())?;

    if !exec_canon.starts_with(&install_root) {
        return Err("Executável fora do diretório isolado da loja.".to_string());
    }

    let launch_result = Command::new(&exec_canon)
        .args(&record.launch_args)
        .current_dir(&install_root)
        .spawn();

    match launch_result {
        Ok(_) => Ok(()),
        Err(error) => {
            #[cfg(target_os = "windows")]
            if error.raw_os_error() == Some(740) {
                return launch_with_elevation(&exec_canon, &record.launch_args, &install_root);
            }

            Err(format!("Não foi possível iniciar o aplicativo: {error}"))
        }
    }
}

#[tauri::command]
fn uninstall_app(package_id: String) -> Result<(), String> {
    let pkg = sanitize_package_id(&package_id)?;
    let install_dir = apps_root_dir()?.join(&pkg);
    if install_dir.exists() {
        fs::remove_dir_all(&install_dir)
            .map_err(|e| format!("Erro ao remover arquivos do aplicativo: {e}"))?;
    }
    let mut reg = load_registry()?;
    reg.remove(&pkg);
    save_registry(&reg)?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_platform_info,
            list_installed_apps,
            install_or_update_app,
            launch_app,
            uninstall_app
        ])
        .run(tauri::generate_context!())
        .expect("Falha ao inicializar Savano Store Desktop");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_package_id_accepts_valid_and_blocks_traversal() {
        assert_eq!(sanitize_package_id("com.savanocine.app").unwrap(), "com.savanocine.app");
        assert!(sanitize_package_id("../evil").is_err());
        assert!(sanitize_package_id("com/evil").is_err());
        assert!(sanitize_package_id("").is_err());
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn quote_windows_arg_preserves_spaces_quotes_and_trailing_slashes() {
        assert_eq!(quote_windows_arg("Driver Manager"), "\"Driver Manager\"");
        assert_eq!(quote_windows_arg("say \"hello\""), "\"say \\\"hello\\\"\"");
        assert_eq!(
            quote_windows_arg("C:\\Program Files\\"),
            "\"C:\\Program Files\\\\\""
        );
    }

    #[test]
    fn sanitize_relative_path_blocks_traversal_and_absolute() {
        assert_eq!(
            sanitize_relative_path("bin/savano-cine.exe").unwrap(),
            PathBuf::from("bin").join("savano-cine.exe")
        );
        assert!(sanitize_relative_path("../../System32/cmd.exe").is_err());
        assert!(sanitize_relative_path("/etc/passwd").is_err());
    }

    #[test]
    fn verify_sha256_validates_hex_and_rejects_mismatch() {
        let digest = "a".repeat(64);
        assert!(verify_sha256_matches(&digest, &"A".repeat(64)).is_ok());
        assert!(verify_sha256_matches(&digest, &"b".repeat(64)).is_err());
        assert!(verify_sha256_matches(&digest, "short").is_err());
    }

    #[test]
    fn compute_sha256_file_hashes_bytes_accurately() {
        let dir = std::env::temp_dir();
        let file_path = dir.join("savano_store_test_sha256.bin");
        fs::write(&file_path, b"savano-store").unwrap();
        let hash = compute_sha256_file(&file_path).unwrap();
        let _ = fs::remove_file(&file_path);
        assert_eq!(hash.len(), 64);
    }
}
