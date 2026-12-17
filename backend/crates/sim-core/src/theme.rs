//! Visual theme for the simulator UI.
//! This enum is shared between backend (Axum handler, SQLite repo) and frontend
//! (design-tokens module, ThemeProvider context).

use serde::{Deserialize, Serialize};

/// Visual theme for the simulator UI.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[non_exhaustive]
pub enum VisualTheme {
    /// Default theme matching the original Mindray colour palette.
    Default,
    /// High-contrast theme for better visibility.
    HighContrast,
    /// Custom theme configured by the user (stored in DB).
    Custom,
}

impl std::fmt::Display for VisualTheme {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            VisualTheme::Default => write!(f, "default"),
            VisualTheme::HighContrast => write!(f, "high_contrast"),
            VisualTheme::Custom => write!(f, "custom"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_is_default() {
        assert_eq!(VisualTheme::Default, VisualTheme::Default);
    }

    #[test]
    fn display_impl() {
        assert_eq!(format!("{}", VisualTheme::Default), "default");
        assert_eq!(format!("{}", VisualTheme::HighContrast), "high_contrast");
        assert_eq!(format!("{}", VisualTheme::Custom), "custom");
    }
}
