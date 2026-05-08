use clap::Parser;
use std::net::SocketAddr;

#[derive(Parser, Clone)]
#[command(name = "navios", about = "Self-hosted maps server")]
pub struct Config {
    /// Address to bind to
    #[arg(long, env = "NAVIOS_BIND", default_value = "0.0.0.0:3000")]
    pub bind: SocketAddr,

    /// Valhalla upstream URLs (comma-separated for fallback)
    #[arg(
        long,
        env = "NAVIOS_VALHALLA_URL",
        value_delimiter = ',',
        default_value = "https://valhalla1.openstreetmap.de"
    )]
    pub valhalla_url: Vec<String>,

    /// Nominatim upstream URLs (comma-separated for fallback)
    #[arg(
        long,
        env = "NAVIOS_NOMINATIM_URL",
        value_delimiter = ',',
        default_value = "https://nominatim.openstreetmap.org"
    )]
    pub nominatim_url: Vec<String>,

    /// Photon upstream URLs (comma-separated for fallback)
    #[arg(
        long,
        env = "NAVIOS_PHOTON_URL",
        value_delimiter = ',',
        default_value = "https://photon.komoot.io"
    )]
    pub photon_url: Vec<String>,

    /// Tile source URL template (e.g. https://tiles.example.com)
    #[arg(long, env = "NAVIOS_TILE_URL")]
    pub tile_url: Option<String>,

    /// Maximum entries per cache partition
    #[arg(long, env = "NAVIOS_CACHE_MAX_SIZE", default_value_t = 10_000)]
    pub cache_max_size: u64,

    /// Cache TTL in seconds
    #[arg(long, env = "NAVIOS_CACHE_TTL_SECS", default_value_t = 300)]
    pub cache_ttl_secs: u64,

    /// CORS allowed origins (comma-separated; empty = allow all for public APIs)
    #[arg(long, env = "NAVIOS_CORS_ORIGINS", value_delimiter = ',')]
    pub cors_origins: Vec<String>,

    /// Bearer token for admin endpoints (cache clear). Required in production.
    #[arg(long, env = "NAVIOS_ADMIN_TOKEN")]
    pub admin_token: Option<String>,
}
