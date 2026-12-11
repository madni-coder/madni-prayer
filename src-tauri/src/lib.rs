#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  // Dev-only: tauri's dev-server proxy builds a reqwest/rustls client, which panics without a process-level provider.
  #[cfg(debug_assertions)]
  let _ = rustls::crypto::ring::default_provider().install_default();
  let mut context = tauri::generate_context!();
  // OTA frontend updates: serve the downloaded bundle (per file, falling back
  // to the assets compiled into this binary). Must wrap the context before
  // the builder consumes it, and be the FIRST plugin so its rollback check
  // runs before any asset is served.
  let hot_update = tauri_plugin_hot_update::install(&mut context);

  tauri::Builder::default()
    .plugin(tauri_plugin_hot_update::init(hot_update))
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_os::init())
    .plugin(tauri_plugin_haptics::init())
    .plugin(tauri_plugin_geolocation::init())
    // Handles both local notifications (test-notification flow) and push
    // notifications (FCM on Android, APNs on iOS). tauri_plugin_notification
    // (the official plugin) was removed: this fork ships the same Android
    // classes under the same package, which caused a dex-merge conflict
    // when both plugins were registered together.
    .plugin(tauri_plugin_notifications::init())
    // Speech-to-text for the Zikr Bolo game (Android WebView has no Web Speech API).
    .plugin(tauri_plugin_stt::init())
    // Native Google account chooser (Android Credential Manager) for sign-in.
    .plugin(tauri_plugin_google_auth::init())
    .setup(|app| {
      // Native "Sign in with Apple" sheet. iOS only: on Android this crate registers a Kotlin class it doesn't ship.
      #[cfg(target_os = "ios")]
      app.handle().plugin(tauri_plugin_sign_in_with_apple::init())?;
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(context)
    .expect("error while running tauri application");
}
