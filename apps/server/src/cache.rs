use moka::future::Cache;
use serde::Serialize;
use std::time::Duration;

pub struct GeoCache {
    geocode: Cache<String, String>,
    autocomplete: Cache<String, String>,
    route: Cache<String, String>,
}

impl GeoCache {
    pub fn new(max_size: u64, ttl_secs: u64) -> Self {
        let ttl = Duration::from_secs(ttl_secs);
        let build = |cap| {
            Cache::builder()
                .max_capacity(cap)
                .time_to_live(ttl)
                .build()
        };
        Self {
            geocode: build(max_size),
            autocomplete: build(max_size),
            route: build(max_size),
        }
    }

    pub async fn get_geocode(&self, key: &str) -> Option<String> {
        self.geocode.get(key).await
    }

    pub async fn set_geocode(&self, key: String, value: String) {
        self.geocode.insert(key, value).await;
    }

    pub async fn get_autocomplete(&self, key: &str) -> Option<String> {
        self.autocomplete.get(key).await
    }

    pub async fn set_autocomplete(&self, key: String, value: String) {
        self.autocomplete.insert(key, value).await;
    }

    pub async fn get_route(&self, key: &str) -> Option<String> {
        self.route.get(key).await
    }

    pub async fn set_route(&self, key: String, value: String) {
        self.route.insert(key, value).await;
    }

    pub fn stats(&self) -> CacheStats {
        CacheStats {
            geocode_size: self.geocode.entry_count(),
            autocomplete_size: self.autocomplete.entry_count(),
            route_size: self.route.entry_count(),
        }
    }

    pub fn clear(&self) {
        self.geocode.invalidate_all();
        self.autocomplete.invalidate_all();
        self.route.invalidate_all();
    }
}

#[derive(Serialize)]
pub struct CacheStats {
    pub geocode_size: u64,
    pub autocomplete_size: u64,
    pub route_size: u64,
}
