use std::sync::Arc;

use crate::cache::GeoCache;
use crate::config::Config;

pub struct AppState {
    pub config: Config,
    pub http: reqwest::Client,
    pub cache: GeoCache,
}

pub type SharedState = Arc<AppState>;
