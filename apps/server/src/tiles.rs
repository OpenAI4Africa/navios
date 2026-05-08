use axum::{
    extract::{Path, State},
    http::{header, StatusCode},
    response::IntoResponse,
};

use crate::state::SharedState;

fn is_safe_tile_segment(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 40
        && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')
        && !s.contains("..")
}

pub async fn get_tile(
    State(state): State<SharedState>,
    Path((z, x, y)): Path<(u32, u32, String)>,
) -> Result<impl IntoResponse, (StatusCode, String)> {
    if z > 22 {
        return Err((StatusCode::BAD_REQUEST, "invalid zoom level".into()));
    }

    if !is_safe_tile_segment(&y) {
        return Err((StatusCode::BAD_REQUEST, "invalid tile coordinate".into()));
    }

    let base = state
        .config
        .tile_url
        .as_deref()
        .ok_or((StatusCode::NOT_FOUND, "tile serving not configured".into()))?;

    let url = format!("{base}/{z}/{x}/{y}");

    let res = state
        .http
        .get(&url)
        .send()
        .await
        .map_err(|e| {
            tracing::warn!("tile upstream error: {e}");
            (StatusCode::BAD_GATEWAY, "tile upstream unavailable".into())
        })?;

    if !res.status().is_success() {
        let status = res.status().as_u16();
        return Err((
            StatusCode::from_u16(status).unwrap_or(StatusCode::BAD_GATEWAY),
            "tile fetch failed".into(),
        ));
    }

    let bytes = res
        .bytes()
        .await
        .map_err(|e| {
            tracing::warn!("tile read error: {e}");
            (StatusCode::BAD_GATEWAY, "tile read failed".into())
        })?;

    Ok((
        [
            (header::CONTENT_TYPE, "application/x-protobuf"),
            (header::CACHE_CONTROL, "public, max-age=86400"),
        ],
        bytes,
    ))
}
