use std::borrow::Cow;
use std::collections::HashMap;
use std::path::{Component, Path, PathBuf};
use std::sync::Arc;

/// A served static asset.
pub struct Asset {
    pub bytes: Cow<'static, [u8]>,
    pub mime: String,
}

pub trait AssetSource: Send + Sync + 'static {
    fn get(&self, path: &str) -> Option<Asset>;
    fn index(&self) -> Option<Asset>;
}

/// Serves static files from a directory on disk.
#[derive(Clone, Debug)]
pub struct DiskAssets {
    root: PathBuf,
}

impl DiskAssets {
    #[must_use]
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    fn safe_relative_path(path: &str) -> Option<PathBuf> {
        let trimmed = path.trim_start_matches('/');
        let rel = Path::new(trimmed);
        let mut clean = PathBuf::new();
        for component in rel.components() {
            match component {
                Component::Normal(part) => clean.push(part),
                Component::CurDir => {}
                Component::ParentDir | Component::RootDir | Component::Prefix(_) => return None,
            }
        }
        Some(clean)
    }
}

impl AssetSource for DiskAssets {
    fn get(&self, path: &str) -> Option<Asset> {
        let rel = Self::safe_relative_path(path)?;
        let full = self.root.join(&rel);
        let bytes = std::fs::read(full).ok()?;
        let mime = mime_guess::from_path(&rel)
            .first_or_octet_stream()
            .to_string();
        Some(Asset {
            bytes: Cow::Owned(bytes),
            mime,
        })
    }

    fn index(&self) -> Option<Asset> {
        self.get("index.html")
    }
}

/// In-memory assets, useful for tests.
#[derive(Clone, Debug, Default)]
pub struct MemoryAssets {
    files: HashMap<String, Vec<u8>>,
}

impl MemoryAssets {
    #[must_use]
    pub fn new(files: HashMap<String, Vec<u8>>) -> Self {
        Self { files }
    }
}

impl AssetSource for MemoryAssets {
    fn get(&self, path: &str) -> Option<Asset> {
        let key = path.trim_start_matches('/').to_string();
        let bytes = self.files.get(&key)?.clone();
        let mime = mime_guess::from_path(&key)
            .first_or_octet_stream()
            .to_string();
        Some(Asset {
            bytes: Cow::Owned(bytes),
            mime,
        })
    }

    fn index(&self) -> Option<Asset> {
        self.get("index.html")
    }
}

#[cfg(feature = "embed")]
#[derive(rust_embed::Embed)]
#[folder = "../../../frontend/dist"]
struct Dist;

/// Serves assets embedded at compile time from `frontend/dist`.
#[cfg(feature = "embed")]
#[derive(Clone, Copy, Debug, Default)]
pub struct EmbeddedAssets;

#[cfg(feature = "embed")]
impl AssetSource for EmbeddedAssets {
    fn get(&self, path: &str) -> Option<Asset> {
        let key = path.trim_start_matches('/');
        Dist::get(key).map(|file| Asset {
            bytes: file.data,
            mime: mime_guess::from_path(key)
                .first_or_octet_stream()
                .to_string(),
        })
    }

    fn index(&self) -> Option<Asset> {
        self.get("index.html")
    }
}

/// Resolves the runtime asset source.
///
/// - `STATIC_DIR` env var => disk directory.
/// - otherwise, with `embed` feature => embedded assets.
/// - otherwise => `frontend/dist` on disk.
#[must_use]
pub fn resolve_assets() -> Arc<dyn AssetSource> {
    if let Ok(dir) = std::env::var("STATIC_DIR") {
        return Arc::new(DiskAssets::new(dir));
    }
    #[cfg(feature = "embed")]
    {
        Arc::new(EmbeddedAssets)
    }
    #[cfg(not(feature = "embed"))]
    {
        Arc::new(DiskAssets::new("frontend/dist"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn write_file(root: &Path, rel: &str, contents: &[u8]) {
        let path = root.join(rel);
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).expect("create parent");
        }
        std::fs::write(path, contents).expect("write file");
    }

    #[test]
    fn disk_assets_reads_index_and_js_with_mime() {
        let dir = tempfile::tempdir().expect("tmp");
        write_file(dir.path(), "index.html", b"<h1>ok</h1>");
        write_file(dir.path(), "assets/app.js", b"console.log(1)");

        let assets = DiskAssets::new(dir.path());
        let index = assets.index().expect("index");
        assert_eq!(index.bytes.as_ref(), b"<h1>ok</h1>");
        assert_eq!(index.mime, "text/html");

        let js = assets.get("assets/app.js").expect("js");
        assert_eq!(js.bytes.as_ref(), b"console.log(1)");
        assert_eq!(js.mime, "text/javascript");
    }

    #[test]
    fn disk_assets_missing_and_traversal_return_none() {
        let dir = tempfile::tempdir().expect("tmp");
        write_file(dir.path(), "index.html", b"ok");
        let assets = DiskAssets::new(dir.path());

        assert!(assets.get("nope.txt").is_none());
        assert!(assets.get("../secret.txt").is_none());
        assert!(assets.get("/../secret.txt").is_none());
        assert!(assets.get("assets/../../secret.txt").is_none());
        assert!(assets.get("/etc/passwd").is_none());
    }

    #[cfg(feature = "embed")]
    #[test]
    fn embedded_assets_has_index() {
        let assets = EmbeddedAssets;
        let index = assets.index().expect("embedded index");
        assert!(!index.bytes.is_empty());
        assert_eq!(index.mime, "text/html");
    }
}
