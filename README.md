# Smart E-Bin React UI

The React/Vite frontend is based on `EBIN.HTML`. Most operational data and account switching remain local demo fixtures; authentication and MQTT are not connected.

All device detail pages read the same latest ESP32 telemetry from `GET /api/telemetry`. The firmware posts the measured fill percentage, lid state, and Wi-Fi RSSI to `POST /api/telemetry` every two seconds; device IDs are not used. Telemetry is kept in Flask memory and its fill history is limited to the latest 1,000 readings; restarting the API clears it.

When image analysis returns the exact `MACH DIEN TU` verdict, Flask sends `POST /control` to the ESP32 with `{"command":"E_WASTE"}`. This only arms the firmware to wait for the ultrasonic hand sensor; the lid opens and the deposit count increments only after a hand is detected within 20 cm. Live camera analysis sends only on a transition into that verdict, preventing a continuously visible item from repeatedly arming the sensor; detection is re-armed after a non-electronic result or five seconds without camera analysis. The ESP32 reports its current LAN IP in telemetry and serves the control endpoint on port 80.

To connect a board, set `wifiSsid`, `wifiPassword`, and `telemetryUrl` in `chay_he_thong/chay_he_thong.ino`. Use the computer's LAN IP (not `localhost`) in `telemetryUrl`, keep the board and computer on the same network, and allow inbound TCP port 5000 through the computer's firewall. The Flask API listens on `0.0.0.0` by default so the ESP32 can reach it; set `CAMERA_API_HOST` to override this.

The interactive map reuses the Esri ArcGIS World Street Map tile URL from `EBIN.HTML` through Leaflet. Map tiles require an internet connection; device markers still use local demo data.

The route planner calls the public OSRM trip endpoint to route two or more selected stops in an open route and draw it. Google Maps Directions (`api=1`) then opens only those selected stops in that order, using the current location as the origin; one selected stop is sent directly as the destination. No Google Maps API key is required.

The **Phân tích hình ảnh** page posts captured or uploaded images to the Python/OpenCV API in `pc-camera/api.py` and defaults to the trained logistic model used by `pc-camera/camera-phan-loai-mach.html`. Training in the HTML page syncs `model.json` to `pc-camera/dataset/model.json`; the API checks that file for updates so React uses the latest training without restarting Flask. With the camera on, React submits 320×240 frames sequentially and refreshes the result continuously. The legacy HSV/edge heuristic remains an optional fallback; uploaded files retain their aspect ratio.

```powershell
cd .\pc-camera
python -m pip install -r requirements.txt
python api.py
```

```powershell
cd .\web
npm.cmd run dev
```

The Vite development server listens on all network interfaces over HTTP. On the computer, open `http://localhost:5173`; browsers treat localhost as a secure context, so camera access can work after permission is granted. Vite proxies `/api` requests to `CAMERA_API_PROXY_TARGET` (default `http://127.0.0.1:5000`), so run the Flask API locally on port 5000.

The preview server uses HTTPS when `web/certs/lan-dev.pfx` exists. For access from another LAN device, use the computer's LAN address and trust the self-signed certificate on that device. Keep the `.pfx` private and do not commit it.

For a public, read-only demo build, run `npm.cmd run build:public-demo` and serve only the generated `dist` directory with a static file server. This build hides image analysis and disables Vite's `/api` proxy; do not expose the regular development server or Flask API to the public Internet.

## Run locally

```powershell
npm.cmd install
```

Demo accounts use the existing email/password pairs (`123456`) shown on the sign-in screen. Use the role selector in the top bar to switch between admin, collector, and user views.

The existing `EBIN.HTML` is kept as a reference while the React interface is developed.

## Cai dat PWA tren iPhone/iPad

1. Dung Safari mo dia chi HTTPS cua ung dung trong cung mang LAN.
2. Tin/chon certificate phat trien neu trinh duyet can xac nhan.
3. Nhan nut Chia se, roi chon **Them vao man hinh chinh**.

Ban build san pham PWA bang lenh `npm.cmd run build` va phuc vu thu muc `dist` qua HTTPS. Service worker chi duoc dang ky o build san pham.
