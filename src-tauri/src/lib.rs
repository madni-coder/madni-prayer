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
      #[cfg(target_os = "ios")]
      grant_motion_permission(app);
      #[cfg(target_os = "ios")]
      draw_under_status_bar(app);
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

/// Qibla compass: WebKit asks the WKUIDelegate before JS may read DeviceOrientation.
/// wry's delegate doesn't implement that method, so WebKit showed its own "would like to
/// access motion and orientation" alert on every launch. Grant it instead
/// (NSMotionUsageDescription is in Info.plist; the page still requests it from a tap).
#[cfg(target_os = "ios")]
fn grant_motion_permission(app: &tauri::App) {
  use block2::Block;
  use objc2::runtime::{AnyClass, AnyObject, Imp, Sel};
  use objc2::{ffi, msg_send, sel};
  use tauri::Manager;

  type Decide = unsafe extern "C-unwind" fn(*mut AnyObject, Sel, *mut AnyObject, *mut AnyObject, *mut AnyObject, &Block<dyn Fn(isize)>);
  unsafe extern "C-unwind" fn decide(_: *mut AnyObject, _: Sel, _: *mut AnyObject, _: *mut AnyObject, _: *mut AnyObject, handler: &Block<dyn Fn(isize)>) {
    handler.call((1,)); // WKPermissionDecisionGrant
  }

  let Some(window) = app.get_webview_window("main") else { return };
  let _ = window.with_webview(|wv| unsafe {
    let webview = wv.inner() as *mut AnyObject;
    let delegate: *mut AnyObject = msg_send![webview, UIDelegate];
    if delegate.is_null() {
      return;
    }
    let imp: Imp = std::mem::transmute(decide as Decide);
    ffi::class_addMethod(
      ffi::object_getClass(delegate) as *mut AnyClass,
      sel!(webView:requestDeviceOrientationAndMotionPermissionForOrigin:initiatedByFrame:decisionHandler:),
      imp,
      c"v@:@@@@?".as_ptr(),
    );
    // WebKit caches which delegate methods exist when the delegate is set, so set it again.
    let _: () = msg_send![webview, setUIDelegate: delegate];
  });
}

/// Header: WKWebView's scroll view auto-insets content below the status bar, so that strip showed
/// the page background above TopNav. Turn that off; the page pads itself with
/// env(safe-area-inset-top) (viewport-fit=cover, set for iOS in layout.js).
#[cfg(target_os = "ios")]
fn draw_under_status_bar(app: &tauri::App) {
  use objc2::msg_send;
  use objc2::runtime::AnyObject;
  use tauri::Manager;

  let Some(window) = app.get_webview_window("main") else { return };
  let _ = window.with_webview(|wv| unsafe {
    let webview = wv.inner() as *mut AnyObject;
    let scroll_view: *mut AnyObject = msg_send![webview, scrollView];
    if !scroll_view.is_null() {
      let _: () = msg_send![scroll_view, setContentInsetAdjustmentBehavior: 2isize]; // UIScrollViewContentInsetAdjustmentNever
    }
  });
}
