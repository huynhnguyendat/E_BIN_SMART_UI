import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import eWasteHome from '../assets/e-waste-home.svg';
import {
  collectors as initialCollectors,
  demoAccounts,
  initialAlerts,
  initialBins,
  members,
  rewards,
  roles,
} from './data.js';

const publicDemo = import.meta.env.MODE === 'public-demo';
const TRAINED_ANALYSIS_MODE = 'model';
const DEFAULT_ANALYSIS_CALIBRATION = {
  weightPcb: 0.45,
  weightDetail: 0.45,
  weightGold: 0.10,
  thresholdMaybe: 40,
  thresholdBoard: 60,
};

const adminNav = [
  { id: 'overview', label: 'Tổng quan', icon: 'space_dashboard', group: 'Vận hành' },
  { id: 'map', label: 'Bản đồ thùng', icon: 'map', group: 'Vận hành' },
  { id: 'alerts', label: 'Cảnh báo', icon: 'notifications', group: 'Vận hành' },
  { id: 'route', label: 'Lộ trình', icon: 'alt_route', group: 'Vận hành' },
  { id: 'image-analysis', label: 'Phân tích hình ảnh', icon: 'image_search', group: 'Vận hành' },
  { id: 'stats', label: 'Thống kê', icon: 'bar_chart', group: 'Quản lý' },
  { id: 'devices', label: 'Thiết bị', icon: 'delete_sweep', group: 'Quản lý' },
  { id: 'users', label: 'Người dùng', icon: 'group', group: 'Quản lý' },
  { id: 'collectors', label: 'Đơn vị thu gom', icon: 'local_shipping', group: 'Quản lý' },
  { id: 'leaderboard', label: 'Bảng xếp hạng', icon: 'emoji_events', group: 'Cộng đồng' },
  { id: 'about', label: 'Hướng dẫn', icon: 'eco', group: 'Thông tin' },
];

const collectorNav = [
  ...adminNav.filter(({ id }) =>
    ['overview', 'map', 'alerts', 'route', 'image-analysis', 'leaderboard', 'about'].includes(id),
  ),
  { id: 'collector-access', label: 'Thu gom điện tử', icon: 'recycling', group: 'Vận hành' },
];
const userNav = [
  { id: 'home', label: 'Trang chủ', icon: 'home', group: 'Khám phá' },
  { id: 'use-bin', label: 'Dùng thùng', icon: 'pin_drop', group: 'Khám phá' },
  { id: 'find', label: 'Tìm thùng gần bạn', icon: 'travel_explore', group: 'Khám phá' },
  { id: 'leaderboard', label: 'Bảng xếp hạng', icon: 'emoji_events', group: 'Cộng đồng' },
  { id: 'profile', label: 'Hồ sơ của tôi', icon: 'account_circle', group: 'Tài khoản' },
  { id: 'about', label: 'Hướng dẫn phân loại', icon: 'eco', group: 'Thông tin' },
];

const mobileNavLabels = {
  home: 'Trang chủ',
  'use-bin': 'Dùng thùng',
  find: 'Tìm điểm',
  leaderboard: 'Xếp hạng',
  profile: 'Hồ sơ',
  overview: 'Tổng quan',
  map: 'Bản đồ',
  alerts: 'Cảnh báo',
  route: 'Lộ trình',
  'collector-access': 'Thu gom điện tử',
};

const pageTitles = {
  home: 'Trang chủ',
  'use-bin': 'Dùng thùng',
  overview: 'Tổng quan vận hành',
  map: 'Bản đồ thùng rác',
  alerts: 'Cảnh báo',
  route: 'Lộ trình thu gom',
  'collector-access': 'Thu gom điện tử',
  'image-analysis': 'Phân tích hình ảnh',
  stats: 'Thống kê & báo cáo',
  devices: 'Quản lý thiết bị',
  users: 'Quản lý người dùng',
  collectors: 'Đơn vị thu gom',
  leaderboard: 'Bảng xếp hạng',
  find: 'Điểm thu gom gần bạn',
  profile: 'Hồ sơ của tôi',
  about: 'Cùng nhau sống xanh',
  place: 'Chi tiết điểm thu gom',
  bin: 'Chi tiết thiết bị',
};

const mobilePageTitles = {
  'use-bin': 'Dùng thùng',
  overview: 'Tổng quan',
  map: 'Bản đồ',
  alerts: 'Cảnh báo',
  route: 'Lộ trình',
  'collector-access': 'Thu gom',
  'image-analysis': 'Phân tích',
  stats: 'Thống kê',
  devices: 'Thiết bị',
  users: 'Người dùng',
  collectors: 'Đơn vị thu gom',
  leaderboard: 'Xếp hạng',
  find: 'Tìm điểm',
  profile: 'Hồ sơ',
  about: 'Hướng dẫn',
  place: 'Điểm thu gom',
  bin: 'Thiết bị',
};

function googleMapsDirectionsUrl(bins) {
  if (!bins.length) return '';
  const destination = bins[bins.length - 1];
  const waypoints = bins.slice(0, -1).map((bin) => `${bin.lat},${bin.lng}`).join('|');
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.lat},${destination.lng}`,
    travelmode: 'driving',
  });
  if (waypoints) params.set('waypoints', waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function Icon({ name, className = '' }) {
  return <span aria-hidden="true" className={`material-symbols-rounded ${className}`}>{name}</span>;
}

function Status({ children, tone = 'green' }) {
  return <span className={`status status-${tone}`}><i />{children}</span>;
}

function Button({ children, variant = '', className = '', ...props }) {
  return <button className={`button ${variant ? `button-${variant}` : ''} ${className}`} {...props}>{children}</button>;
}

async function readApiResponse(response) {
  const body = await response.text();
  let payload = null;
  if (body) {
    try {
      payload = JSON.parse(body);
    } catch {
      if (response.ok) throw new Error('API trả về dữ liệu không phải JSON hợp lệ.');
    }
  }
  if (!response.ok) {
    throw new Error(payload?.error || `API trả về mã ${response.status}.`);
  }
  if (!payload || typeof payload !== 'object') {
    throw new Error('API không trả về dữ liệu hợp lệ.');
  }
  return payload;
}

function Metric({ label, value, note, icon, tone = 'green' }) {
  return (
    <article className="card metric-card">
      <div className={`metric-icon tone-${tone}`}><Icon name={icon} /></div>
      <div className="metric-copy">
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{note}</span>
      </div>
    </article>
  );
}

function PageIntro({ eyebrow, title, description, action }) {
  return (
    <div className="page-intro">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

function Chart({ type = 'line', compact = false }) {
  const values = type === 'bars'
    ? [38, 55, 42, 69, 48, 77, 60, 88, 52, 72, 94, 65]
    : [31, 44, 38, 55, 48, 65, 53, 71, 62, 82, 72, 91];
  const points = values.map((value, index) => `${24 + index * 54},${150 - value}`).join(' ');
  const labels = compact
    ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
    : ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];

  return (
    <div className={`chart-wrap ${compact ? 'chart-compact' : ''}`}>
      <div className="chart-y-labels"><span>100%</span><span>75%</span><span>50%</span><span>25%</span></div>
      <svg className="chart" viewBox="0 0 640 180" role="img" aria-label="Biểu đồ dữ liệu demo">
        <defs>
          <linearGradient id={`chart-fill-${type}-${compact}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#36a875" stopOpacity=".22" />
            <stop offset="100%" stopColor="#36a875" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[30, 65, 100, 135].map((y) => <line key={y} x1="20" x2="630" y1={y} y2={y} className="chart-grid" />)}
        {type === 'bars'
          ? values.map((value, index) => (
            <rect key={index} x={29 + index * 51} y={150 - value} width="25" height={value} rx="6" className="chart-bar" />
          ))
          : <>
            <polygon points={`24,150 ${points} 618,150`} fill={`url(#chart-fill-${type}-${compact})`} />
            <polyline points={points} className="chart-line" />
            {values.map((value, index) => <circle key={index} cx={24 + index * 54} cy={150 - value} r="3.5" className="chart-dot" />)}
          </>}
        {labels.map((label, index) => <text key={label} x={24 + index * (580 / (labels.length - 1))} y="174" textAnchor="middle" className="chart-label">{label}</text>)}
      </svg>
    </div>
  );
}

function MapPanel({ bins, onSelect, large = false, routePoints = null }) {
  const mapElement = useRef(null);
  const mapInstance = useRef(null);
  const markerLayer = useRef(null);
  const routeLayer = useRef(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!mapElement.current) return undefined;

    const map = L.map(mapElement.current, {
      zoomControl: true,
      attributionControl: true,
      minZoom: 11,
      maxZoom: 19,
    }).setView([16.06, 108.2], 12);

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri',
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    mapInstance.current = map;
    const resizeFrame = requestAnimationFrame(() => map.invalidateSize(true));

    return () => {
      cancelAnimationFrame(resizeFrame);
      markerLayer.current?.remove();
      markerLayer.current = null;
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    markerLayer.current?.remove();
    const layer = L.featureGroup();
    bins.forEach((bin) => {
      const color = bin.status === 'Offline'
        ? '#6B7C8F'
        : bin.fill >= 80
          ? '#FF5A6A'
          : bin.fill >= 60
            ? '#FBBF24'
            : '#34D399';
      const label = document.createElement('span');
      label.textContent = bin.name;

      const popup = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = bin.name;
      const details = document.createElement('div');
      details.textContent = `Mức đầy: ${Math.round(bin.fill)}% · ${bin.status}`;
      popup.append(title, details);

      if (onSelectRef.current) {
        const detailButton = document.createElement('button');
        detailButton.className = 'map-popup-link';
        detailButton.type = 'button';
        detailButton.textContent = 'Xem chi tiết';
        detailButton.addEventListener('click', () => onSelectRef.current?.(bin));
        popup.append(detailButton);
      }

      L.circleMarker([bin.lat, bin.lng], {
        radius: 11,
        weight: 2,
        color: '#fff',
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindTooltip(label, {
          permanent: true,
          direction: 'top',
          offset: [0, -10],
          className: 'ebin-map-label',
        })
        .bindPopup(popup)
        .addTo(layer);
    });

    layer.addTo(map);
    markerLayer.current = layer;
    if (bins.length > 1) {
      map.fitBounds(layer.getBounds().pad(0.18), { maxZoom: 14, animate: false });
    } else if (bins.length === 1) {
      map.setView([bins[0].lat, bins[0].lng], 14, { animate: false });
    }
    requestAnimationFrame(() => map.invalidateSize(true));
  }, [bins]);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !routePoints?.length) return undefined;

    routeLayer.current?.remove();
    const line = L.polyline(routePoints, {
      color: '#2563EB',
      weight: 5,
      opacity: 0.82,
      dashArray: '8 7',
    }).addTo(map);
    routeLayer.current = line;
    map.fitBounds(line.getBounds().pad(0.18), { maxZoom: 15, animate: false });
    requestAnimationFrame(() => map.invalidateSize(true));

    return () => {
      line.remove();
      if (routeLayer.current === line) routeLayer.current = null;
    };
  }, [routePoints]);

  return (
    <div className={`map-canvas ${large ? 'map-large' : ''}`} ref={mapElement} role="region" aria-label="Bản đồ thùng rác tại Đà Nẵng">
      <div className="map-legend"><span><i className="legend-green" /> Bình thường</span><span><i className="legend-amber" /> Gần đầy</span><span><i className="legend-red" /> Đầy</span><span><i className="legend-gray" /> Offline</span></div>
    </div>
  );
}

function App() {
  const [role, setRole] = useState(null);
  const [page, setPage] = useState('login');
  const [user, setUser] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [bins, setBins] = useState(initialBins);
  const [alerts, setAlerts] = useState(initialAlerts);
  const [collectorList, setCollectorList] = useState(initialCollectors);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [alertFilter, setAlertFilter] = useState('Chưa xử lý');
  const [toast, setToast] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [selectedBin, setSelectedBin] = useState(null);
  const [selectedRoute, setSelectedRoute] = useState(['ebin-01']);
  const [profileTab, setProfileTab] = useState('Đổi quà');
  const roleNav = role === 'user' ? userNav : role === 'collector' ? collectorNav : adminNav;
  const nav = publicDemo ? roleNav.filter(({ id }) => id !== 'image-analysis') : roleNav;
  const mobileNav = role === 'user'
    ? userNav.filter(({ id }) => ['home', 'use-bin', 'find', 'profile'].includes(id))
    : nav.filter(({ id }) => ['overview', 'map', 'alerts', 'route', 'collector-access'].includes(id));

  useEffect(() => {
    if (!mobileMenu) return undefined;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileMenu(false);
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileMenu]);

  const filteredPlaces = useMemo(() => bins
    .filter((bin) => {
      const matchesSearch = `${bin.name} ${bin.address}`.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'));
      const matchesStatus = statusFilter === 'Tất cả'
        || (statusFilter === 'Đang tiếp nhận' && bin.status !== 'Offline' && bin.status !== 'Đầy')
        || bin.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => a.fill - b.fill), [bins, search, statusFilter]);

  const notify = (message) => {
    setToast(message);
    window.clearTimeout(notify.timeout);
    notify.timeout = window.setTimeout(() => setToast(''), 2600);
  };

  const openDemo = (account) => {
    setRole(account.role);
    setUser(account);
    setPage(account.role === 'user' ? 'home' : 'overview');
    setMobileMenu(false);
  };

  const selectRole = (nextRole) => {
    setRole(nextRole);
    setUser(demoAccounts.find((account) => account.role === nextRole));
    setSelectedBin(null);
    setPage(nextRole === 'user' ? 'home' : 'overview');
  };

  const navigate = (nextPage) => {
    setPage(nextPage);
    setSelectedBin(null);
    setMobileMenu(false);
  };

  const openSelectedBin = () => {
    setPage(role === 'user' ? 'place' : 'bin');
    setMobileMenu(false);
  };

  const resolveAlert = (id) => {
    setAlerts((current) => current.map((alert) => alert.id === id ? { ...alert, done: true } : alert));
    notify('Đã cập nhật trạng thái cảnh báo.');
  };

  const collectBin = (bin) => {
    setBins((current) => current.map((item) => item.id === bin.id
      ? { ...item, fill: 8, status: 'Bình thường' }
      : item));
    setSelectedBin((current) => current?.id === bin.id
      ? { ...current, fill: 8, status: 'Bình thường' }
      : current);
    notify(`Đã ghi nhận thu gom tại ${bin.name}.`);
  };

  const updateBinTelemetry = useCallback((telemetry) => {
    const fill = telemetry.fillPercent;
    const status = !telemetry.online
      ? 'Offline'
      : fill === null
        ? 'Bình thường'
        : fill >= 85
          ? 'Đầy'
          : fill >= 60
            ? 'Gần đầy'
            : 'Bình thường';
    const update = (bin) => ({ ...bin, ...(fill === null ? {} : { fill }), status });
    setBins((current) => current.map(update));
    setSelectedBin((current) => current ? update(current) : current);
  }, []);

  const handleSignIn = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const password = String(formData.get('password') || '');
    const account = demoAccounts.find((item) => item.email === email && item.password === password);
    if (account) {
      openDemo(account);
      return;
    }
    if (isSigningIn) return;

    setIsSigningIn(true);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const result = await readApiResponse(response);
      if (
        typeof result.uid !== 'string'
        || !result.uid
        || typeof result.name !== 'string'
        || typeof result.email !== 'string'
        || typeof result.token !== 'string'
        || !result.token
        || !roles[result.role]
      ) {
        throw new Error('API không trả về thông tin tài khoản hợp lệ.');
      }

      setUser(result);
      setRole(result.role);
      setPage(result.role === 'user' ? 'home' : 'overview');
      notify('Đăng nhập thành công.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể đăng nhập lúc này.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    if (isRegistering) return;
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const password = String(formData.get('password') || '');
    const confirmPassword = String(formData.get('confirmPassword') || '');

    if (!name || name.length > 60) {
      notify('Họ tên phải từ 1 đến 60 ký tự.');
      return;
    }
    if (password.length < 8) {
      notify('Mật khẩu phải có ít nhất 8 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      notify('Mật khẩu xác nhận không khớp.');
      return;
    }

    setIsRegistering(true);
    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const result = await readApiResponse(response);
      if (
        result.role !== 'user'
        || typeof result.uid !== 'string'
        || !result.uid
        || typeof result.name !== 'string'
        || typeof result.email !== 'string'
      ) {
        throw new Error('API không trả về thông tin tài khoản hợp lệ.');
      }

      setUser({
        uid: result.uid,
        name: result.name,
        email: result.email,
        role: 'user',
      });
      setRole('user');
      setPage('home');
      notify('Đăng ký thành công. Chào mừng bạn đến với Smart E-Bin!');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể đăng ký lúc này.');
    } finally {
      setIsRegistering(false);
    }
  };

  const renderPage = () => {
    if (page === 'login') {
      return (
        <LoginPage
          onLogin={handleSignIn}
          onDemo={openDemo}
          onRegister={() => setPage('register')}
          isSubmitting={isSigningIn}
        />
      );
    }
    if (page === 'register') {
      return (
        <RegisterPage
          onRegister={handleRegister}
          onLogin={() => setPage('login')}
          isSubmitting={isRegistering}
        />
      );
    }
    if (page === 'home' && role === 'user') return <UserHomePage bins={bins} onNavigate={navigate} />;
    if (page === 'use-bin' && role === 'user') return <UseBinPage />;
    if (page === 'collector-access' && role === 'collector') return <CollectorAccessPage bins={bins} />;
    if (page === 'overview') return <OverviewPage role={role} bins={bins} alerts={alerts} onNavigate={navigate} onSelect={setSelectedBin} />;
    if (page === 'map') return <MapPage bins={bins} onSelect={setSelectedBin} />;
    if (page === 'alerts') return <AlertsPage alerts={alerts} filter={alertFilter} setFilter={setAlertFilter} onResolve={resolveAlert} onSelectBin={setSelectedBin} />;
    if (page === 'route') return <RoutePage bins={bins} selected={selectedRoute} setSelected={setSelectedRoute} onCollect={collectBin} onNotify={notify} />;
    if (page === 'image-analysis') return publicDemo
      ? <OverviewPage role={role} bins={bins} alerts={alerts} onNavigate={navigate} onSelect={setSelectedBin} />
      : <ImageAnalysisPage />;
    if (page === 'stats') return <StatsPage />;
    if (page === 'devices') return <DevicesPage bins={bins} setBins={setBins} onNotify={notify} onSelect={setSelectedBin} />;
    if (page === 'users') return <UsersPage />;
    if (page === 'collectors') return <CollectorsPage collectors={collectorList} setCollectors={setCollectorList} onNotify={notify} />;
    if (page === 'leaderboard') return <LeaderboardPage isDemo={publicDemo || demoAccounts.some((account) => account.email === user?.email)} />;
    if (page === 'find') return <FindPage bins={filteredPlaces} search={search} setSearch={setSearch} statusFilter={statusFilter} setStatusFilter={setStatusFilter} onSelect={setSelectedBin} />;
    if (page === 'profile') return <ProfilePage tab={profileTab} setTab={setProfileTab} onNotify={notify} />;
    if (page === 'about') return <AboutPage />;
    if (page === 'bin' && selectedBin) return <BinPage bin={selectedBin} onBack={() => navigate(role === 'user' ? 'find' : 'overview')} onCollect={collectBin} onNotify={notify} onTelemetry={updateBinTelemetry} />;
    if (page === 'place' && selectedBin) return <PlacePage bin={selectedBin} onBack={() => navigate('find')} onNotify={notify} />;
    return <OverviewPage role={role} bins={bins} alerts={alerts} onNavigate={navigate} onSelect={setSelectedBin} />;
  };

  if (!role) return <div className="login-shell">{renderPage()}{toast && <div className="toast"><Icon name="info" />{toast}</div>}</div>;

  const currentTitle = pageTitles[page] || pageTitles.overview;
  const groupedNav = nav.reduce((groups, item) => {
    (groups[item.group] ||= []).push(item);
    return groups;
  }, {});

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileMenu && <button className="mobile-scrim" aria-label="Đóng menu" onClick={() => setMobileMenu(false)} />}
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`} aria-label="Menu điều hướng">
        <div className="brand-row">
          <div className="brand-mark"><Icon name="recycling" /></div>
          <div className="brand-name"><b>SMART E-BIN</b><span>Waste, reimagined.</span></div>
          <button className="icon-button collapse-button" aria-label="Thu gọn menu" onClick={() => setCollapsed(!collapsed)}><Icon name="left_panel_close" /></button>
        </div>
        <div className="workspace-switch"><span className="workspace-avatar"><Icon name="apartment" /></span><span><b>Đà Nẵng</b><small>Không gian làm việc</small></span><Icon name="unfold_more" className="workspace-chevron" /></div>
        <nav className="side-nav" aria-label="Điều hướng chính">
          {Object.entries(groupedNav).map(([group, entries]) => (
            <div className="nav-section" key={group}>
              <span className="nav-heading">{group}</span>
              {entries.map((item) => (
                <button key={item.id} className={`nav-link ${page === item.id ? 'nav-active' : ''}`} onClick={() => navigate(item.id)} title={item.label}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  {item.id === 'alerts' && alerts.some((alert) => !alert.done) && <i className="nav-count">{alerts.filter((alert) => !alert.done).length}</i>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="connection-card"><span className="connection-dot" /><span><b>Chế độ demo</b><small>API chưa kết nối</small></span><Icon name="more_horiz" /></div>
          <div className="sidebar-user">
            <span className="user-avatar">{user?.name?.split(' ').slice(-2).map((part) => part[0]).join('')}</span>
            <span className="user-meta"><b>{user?.name}</b><small>{roles[role].label}</small></span>
            <button className="icon-button" title="Đăng xuất" onClick={() => { setRole(null); setUser(null); setPage('login'); }}><Icon name="logout" /></button>
          </div>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu-button" aria-label="Mở menu" onClick={() => setMobileMenu(true)}><Icon name="menu" /></button>
            <div className="breadcrumbs"><span>Smart E-Bin</span><Icon name="chevron_right" /><b className="breadcrumb-desktop-title">{currentTitle}</b><b className="breadcrumb-mobile-title">{mobilePageTitles[page] || currentTitle}</b></div>
          </div>
          <div className="topbar-actions">
            <label className="role-picker"><Icon name={roles[role].icon} /><select aria-label="Chọn vai trò demo" value={role} onChange={(event) => selectRole(event.target.value)}>{Object.entries(roles).map(([key, item]) => <option value={key} key={key}>{item.label}</option>)}</select><Icon name="expand_more" /></label>
            <button className="icon-button notification-button" aria-label="Xem cảnh báo" onClick={() => navigate('alerts')}><Icon name="notifications" />{alerts.some((alert) => !alert.done) && <i />}</button>
            <div className="topbar-date"><span>Hôm nay</span><b>{new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())}</b></div>
          </div>
        </header>
        <main className="content-area">{renderPage()}</main>
      </section>
      <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh">
        {mobileNav.map((item) => {
          const activePage = page === 'bin' ? 'overview' : page === 'place' ? 'find' : page;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-link ${isActive ? 'mobile-nav-active' : ''}`}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <Icon name={item.icon} />
              <span>{mobileNavLabels[item.id] || item.label}</span>
            </button>
          );
        })}
      </nav>
      {selectedBin && (page === 'overview' || page === 'map' || page === 'alerts' || page === 'devices' || page === 'find')
        && <BinQuickView bin={selectedBin} role={role} onClose={() => setSelectedBin(null)} onOpen={openSelectedBin} />}
      {toast && <div className="toast"><Icon name="check_circle" />{toast}</div>}
    </div>
  );
}

function AuthLayout({ children }) {
  return (
    <div className="login-layout">
      <section className="login-story">
        <div className="login-brand"><span className="brand-mark"><Icon name="recycling" /></span><b>SMART E-BIN</b></div>
        <div className="story-copy">
          <span className="eyebrow">MỘT THÀNH PHỐ XANH HƠN</span>
          <h1>Rác thải điện tử.<br /><em>Giải pháp thông minh.</em></h1>
          <p>Kết nối cộng đồng, điểm thu gom và đơn vị xử lý để mỗi thiết bị cũ có một hành trình mới.</p>
        </div>
        <div className="story-art">
          <div className="story-orbit orbit-one" /><div className="story-orbit orbit-two" />
          <div className="story-bin"><Icon name="delete" /><span>SMART<br />E-BIN</span></div>
          <span className="floating-chip chip-one"><Icon name="eco" /> Tái chế đúng cách</span>
          <span className="floating-chip chip-two"><Icon name="monitoring" /> Thành phố thông minh</span>
        </div>
        <span className="story-footnote">♻  Giảm rác thải · Tăng giá trị tuần hoàn</span>
      </section>
      <section className="login-panel">{children}</section>
    </div>
  );
}

function LoginPage({ onLogin, onDemo, onRegister, isSubmitting }) {
  return (
    <AuthLayout>
      <div className="login-form-wrap">
        <span className="eyebrow">CHÀO MỪNG TRỞ LẠI</span>
        <h2>Đăng nhập hệ thống</h2>
        <p className="login-subtitle">Đăng nhập tài khoản E-Bin hoặc chọn một tài khoản demo.</p>
        <form onSubmit={onLogin}>
          <label htmlFor="email">Email</label>
          <div className="input-with-icon"><Icon name="mail" /><input autoComplete="username" id="email" name="email" type="email" placeholder="name@example.com" required /></div>
          <label htmlFor="password">Mật khẩu</label>
          <div className="input-with-icon"><Icon name="lock" /><input autoComplete="current-password" id="password" name="password" type="password" placeholder="Nhập mật khẩu" required /></div>
          <div className="login-options"><label className="check-label"><input type="checkbox" /> Ghi nhớ đăng nhập</label><a href="#demo">Quên mật khẩu?</a></div>
          <Button variant="primary" className="login-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Đang đăng nhập...' : <>Đăng nhập <Icon name="arrow_forward" /></>}
          </Button>
        </form>
        <p className="auth-switch">Chưa có tài khoản? <button type="button" onClick={onRegister}>Đăng ký ngay</button></p>
        <div className="demo-divider"><span />Tài khoản dùng thử<span /></div>
        <div className="demo-accounts">
          {demoAccounts.map((account) => (
            <button key={account.role} onClick={() => onDemo(account)} className="demo-account">
              <span className={`demo-avatar demo-${account.role}`}><Icon name={roles[account.role].icon} /></span>
              <span><b>{roles[account.role].shortLabel}</b><small>{account.email}</small></span>
              <Icon name="arrow_outward" className="demo-arrow" />
            </button>
          ))}
        </div>
        <p className="api-note"><Icon name="info" /> Đăng ký tài khoản mới cần API Flask đang chạy.</p>
      </div>
    </AuthLayout>
  );
}

function RegisterPage({ onRegister, onLogin, isSubmitting }) {
  return (
    <AuthLayout>
      <div className="login-form-wrap register-form-wrap">
        <span className="eyebrow">BẮT ĐẦU SỐNG XANH</span>
        <h2>Tạo tài khoản</h2>
        <p className="login-subtitle">Gia nhập cộng đồng và theo dõi hành trình tái chế của bạn.</p>
        <form onSubmit={onRegister}>
          <label htmlFor="register-name">Họ và tên</label>
          <div className="input-with-icon"><Icon name="person" /><input autoComplete="name" id="register-name" name="name" type="text" maxLength={60} placeholder="Nguyễn Minh Anh" required /></div>
          <label htmlFor="register-email">Email</label>
          <div className="input-with-icon"><Icon name="mail" /><input autoComplete="email" id="register-email" name="email" type="email" maxLength={254} placeholder="name@example.com" required /></div>
          <label htmlFor="register-password">Mật khẩu</label>
          <div className="input-with-icon"><Icon name="lock" /><input autoComplete="new-password" id="register-password" name="password" type="password" minLength={8} maxLength={4096} placeholder="Ít nhất 8 ký tự" required /></div>
          <label htmlFor="register-confirm-password">Xác nhận mật khẩu</label>
          <div className="input-with-icon"><Icon name="lock_reset" /><input autoComplete="new-password" id="register-confirm-password" name="confirmPassword" type="password" minLength={8} maxLength={4096} placeholder="Nhập lại mật khẩu" required /></div>
          <Button variant="primary" className="login-submit register-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Đang tạo tài khoản...' : <>Tạo tài khoản <Icon name="arrow_forward" /></>}
          </Button>
        </form>
        <p className="auth-switch">Đã có tài khoản? <button type="button" onClick={onLogin}>Đăng nhập</button></p>
      </div>
    </AuthLayout>
  );
}

function OverviewPage({ role, bins, alerts, onNavigate, onSelect }) {
  const onlineBins = bins.filter((bin) => bin.status !== 'Offline');
  const urgent = [...onlineBins].sort((a, b) => b.fill - a.fill).slice(0, 4);
  const isCollector = role === 'collector';
  return (
    <>
      <PageIntro
        eyebrow={isCollector ? 'TRUNG TÂM ĐIỀU PHỐI' : 'TỔNG QUAN HỆ THỐNG'}
        title={isCollector ? 'Sẵn sàng cho một ngày xanh?' : 'Chào buổi sáng, Quản trị viên'}
        description={isCollector ? 'Theo dõi điểm cần thu gom và sắp xếp lộ trình hiệu quả.' : 'Đây là tình hình hoạt động của hệ thống Smart E-Bin hôm nay.'}
        action={<Button onClick={() => onNavigate(isCollector ? 'route' : 'devices')}><Icon name={isCollector ? 'alt_route' : 'add'} />{isCollector ? 'Tạo lộ trình' : 'Thêm thiết bị'}</Button>}
      />
      <div className="metrics-grid">
        <Metric label="Tổng số thùng" value={bins.length} note="đang quản lý" icon="delete_sweep" />
        <Metric label="Cần thu gom" value={onlineBins.filter((bin) => bin.fill >= 80).length} note="đạt ngưỡng cảnh báo" icon="priority_high" tone="amber" />
        <Metric label="Đang hoạt động" value={`${onlineBins.length}/${bins.length}`} note="kết nối ổn định" icon="sensors" tone="blue" />
        <Metric label="Rác đã thu gom" value="248 kg" note="tăng 12% tháng này" icon="recycling" tone="purple" />
      </div>
      <div className="dashboard-grid">
        <section className="card map-card">
          <div className="section-heading"><div><h2>Bản đồ điểm thu gom</h2><p>Theo dõi trạng thái thùng theo thời gian thực</p></div><button className="text-button" onClick={() => onNavigate('map')}>Xem bản đồ <Icon name="arrow_forward" /></button></div>
          <MapPanel bins={bins} onSelect={onSelect} />
        </section>
        <section className="card priority-card">
          <div className="section-heading"><div><h2>Ưu tiên thu gom</h2><p>Các thùng cần được xử lý sớm</p></div><button className="icon-button" aria-label="Xem tất cả" onClick={() => onNavigate('route')}><Icon name="arrow_outward" /></button></div>
          <div className="priority-list">{urgent.map((bin, index) => (
            <button key={bin.id} className="priority-item" onClick={() => onSelect(bin)}>
              <span className={`priority-index ${index === 0 ? 'priority-highlight' : ''}`}>0{index + 1}</span>
              <span className="priority-copy"><b>{bin.name}</b><small><Icon name="location_on" />{bin.address.split(',').slice(-2).join(',')}</small></span>
              <span className={`fill-number ${bin.fill >= 80 ? 'text-red' : bin.fill >= 60 ? 'text-amber' : ''}`}>{bin.fill}%</span>
            </button>
          ))}</div>
          <button className="button button-quiet full-width" onClick={() => onNavigate('route')}>Mở danh sách lộ trình <Icon name="arrow_forward" /></button>
        </section>
      </div>
      <div className="lower-grid">
        <section className="card">
          <div className="section-heading"><div><h2>Mức đầy trung bình</h2><p>Thay đổi trong 24 giờ qua</p></div><span className="mini-select">24 giờ <Icon name="expand_more" /></span></div>
          <Chart />
        </section>
        <section className="card activity-card">
          <div className="section-heading"><div><h2>Hoạt động gần đây</h2><p>Cập nhật mới nhất trong hệ thống</p></div><button className="text-button" onClick={() => onNavigate('alerts')}>Tất cả <Icon name="arrow_forward" /></button></div>
          <div className="activity-list">
            <Activity icon="delete" tone="red" title="Thùng đạt ngưỡng đầy" detail="Vincom Plaza · Mức đầy 92%" time="2 phút trước" />
            <Activity icon="local_shipping" tone="green" title="Hoàn tất thu gom" detail="Chợ Cồn · Đơn vị Môi trường ĐN" time="38 phút trước" />
            <Activity icon="sensors_off" tone="amber" title="Thiết bị mất kết nối" detail="Sân bay Đà Nẵng" time="1 giờ trước" />
          </div>
        </section>
      </div>
      <div className="dashboard-footer-note"><Icon name="verified_user" /> Hệ thống đang ở chế độ xem trước. Dữ liệu hiển thị là dữ liệu mẫu.</div>
      <span className="sr-only">{alerts.filter((alert) => !alert.done).length} cảnh báo đang mở</span>
    </>
  );
}

function Activity({ icon, tone, title, detail, time }) {
  return <div className="activity-item"><span className={`activity-icon activity-${tone}`}><Icon name={icon} /></span><span className="activity-copy"><b>{title}</b><small>{detail}</small></span><time>{time}</time></div>;
}

function MapPage({ bins, onSelect }) {
  return <><PageIntro eyebrow="GIÁM SÁT TRỰC QUAN" title="Bản đồ thùng rác" description="Vị trí và tình trạng các điểm thu gom tại Đà Nẵng." action={<Button><Icon name="filter_list" />Bộ lọc</Button>} /><section className="card full-map-card"><div className="section-heading"><div><h2>Tất cả điểm thu gom</h2><p>{bins.length} thiết bị trên bản đồ</p></div><Status>Đang cập nhật</Status></div><MapPanel bins={bins} onSelect={onSelect} large /></section></>;
}

function AlertsPage({ alerts, filter, setFilter, onResolve, onSelectBin }) {
  const visible = alerts.filter((alert) => filter === 'Tất cả' || !alert.done);
  return (
    <>
      <PageIntro eyebrow="THEO DÕI THIẾT BỊ" title="Trung tâm cảnh báo" description="Kiểm tra và xử lý các tình huống cần chú ý." action={<Button><Icon name="tune" />Tùy chỉnh cảnh báo</Button>} />
      <div className="alert-summary">
        <Metric label="Chưa xử lý" value={alerts.filter((alert) => !alert.done).length} note="cần được kiểm tra" icon="notifications_active" tone="red" />
        <Metric label="Khẩn cấp" value={alerts.filter((alert) => alert.level === 'Khẩn cấp' && !alert.done).length} note="ưu tiên xử lý ngay" icon="error" tone="amber" />
        <Metric label="Đã xử lý hôm nay" value={12 + alerts.filter((alert) => alert.done).length} note="trong 24 giờ qua" icon="task_alt" />
      </div>
      <section className="card table-card">
        <div className="table-toolbar"><div><h2>Danh sách cảnh báo</h2><p>{visible.length} mục được hiển thị</p></div><div className="segmented-control">{['Chưa xử lý', 'Tất cả'].map((item) => <button key={item} className={filter === item ? 'selected' : ''} onClick={() => setFilter(item)}>{item}</button>)}</div></div>
        <div className="table-scroll"><table><thead><tr><th>Loại cảnh báo</th><th>Thiết bị</th><th>Mức độ</th><th>Thời gian</th><th>Trạng thái</th><th /></tr></thead><tbody>
          {visible.map((alert) => {
            const bin = initialBins.find((item) => item.id === alert.binId);
            return <tr key={alert.id}><td><b>{alert.type}</b><small className="table-subtitle">{alert.message}</small></td><td><button className="table-link" onClick={() => bin && onSelectBin(bin)}>{bin?.name || alert.binId}</button></td><td><Status tone={alert.level === 'Khẩn cấp' ? 'red' : alert.level === 'Cảnh báo' ? 'amber' : 'blue'}>{alert.level}</Status></td><td>{alert.time}</td><td>{alert.done ? <Status>Đã xử lý</Status> : <Status tone="amber">Đang chờ</Status>}</td><td>{!alert.done && <Button className="small-button" onClick={() => onResolve(alert.id)}>Xử lý</Button>}</td></tr>;
          })}
        </tbody></table></div>
      </section>
    </>
  );
}

function RoutePage({ bins, selected, setSelected, onCollect, onNotify }) {
  const [routeResult, setRouteResult] = useState(null);
  const [routing, setRouting] = useState(false);
  const [routeError, setRouteError] = useState('');
  const candidates = bins.filter((bin) => bin.status !== 'Offline').sort((a, b) => b.fill - a.fill);
  const selectedBins = candidates.filter((bin) => selected.includes(bin.id));
  const stops = routeResult?.stops || selectedBins.map((bin) => ({ bin, distanceMeters: null }));

  const clearRoute = () => {
    setRouteResult(null);
    setRouteError('');
  };

  const toggle = (id) => {
    clearRoute();
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  };

  const createRoute = async () => {
    if (!selectedBins.length) return;

    setRouting(true);
    setRouteError('');
    setRouteResult(null);

    if (selectedBins.length === 1) {
      setRouteResult({
        stops: [{ bin: selectedBins[0], distanceMeters: null }],
        points: [],
        distanceKm: null,
        durationMinutes: null,
        googleMapsUrl: googleMapsDirectionsUrl(selectedBins),
      });
      setRouting(false);
      onNotify('Đã tạo điểm đến. Google Maps sẽ dùng vị trí hiện tại làm điểm xuất phát.');
      return;
    }

    const coordinates = selectedBins
      .map((bin) => [bin.lat, bin.lng])
      .map(([lat, lng]) => `${lng},${lat}`)
      .join(';');
    const endpoint = `https://router.project-osrm.org/trip/v1/driving/${coordinates}?roundtrip=false&source=first&destination=last&overview=full&geometries=geojson&steps=false`;

    try {
      const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Dịch vụ lập tuyến trả về mã ${response.status}.`);

      const data = await response.json();
      const trip = data.trips?.[0];
      if (data.code !== 'Ok' || !trip?.geometry?.coordinates?.length) {
        throw new Error(data.message || 'Không tìm thấy đường đi phù hợp.');
      }

      const waypointIndexes = Array.isArray(data.waypoints)
        ? data.waypoints.map((waypoint) => waypoint.waypoint_index)
        : [];
      const orderedBins = waypointIndexes
        .map((index) => selectedBins[index])
        .filter(Boolean);

      if (orderedBins.length !== selectedBins.length) {
        throw new Error('Dịch vụ lập tuyến trả về thứ tự điểm không hợp lệ.');
      }

      const googleMapsUrl = googleMapsDirectionsUrl(orderedBins);

      setRouteResult({
        stops: orderedBins.map((bin, index) => ({
          bin,
          distanceMeters: index === 0 ? null : trip.legs?.[index - 1]?.distance ?? null,
        })),
        points: trip.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        distanceKm: trip.distance / 1000,
        durationMinutes: Math.ceil(trip.duration / 60),
        googleMapsUrl,
      });
      onNotify('Đã tính tuyến qua các điểm đã chọn.');
    } catch (error) {
      console.error('Không tạo được lộ trình thu gom:', error);
      setRouteError(error instanceof Error ? error.message : 'Lỗi không xác định khi tạo lộ trình.');
    } finally {
      setRouting(false);
    }
  };

  return (
    <>
      <PageIntro
        eyebrow="ĐIỀU PHỐI THU GOM"
        title="Lộ trình thông minh"
        description="Chọn các thùng cần thu gom. Google Maps sẽ dùng vị trí hiện tại làm điểm xuất phát."
        action={<Button onClick={createRoute} variant="primary" disabled={!selectedBins.length || routing}><Icon name={routing ? 'progress_activity' : 'alt_route'} />{routing ? 'Đang tạo lộ trình…' : 'Tạo lộ trình'}</Button>}
      />
      <div className="route-layout">
        <section className="card route-map-card"><div className="section-heading"><div><h2>Khu vực hoạt động</h2><p>Tuyến đường qua các điểm đã chọn</p></div><span className="mini-select"><Icon name="near_me" />Đà Nẵng</span></div><MapPanel bins={bins.filter((bin) => bin.status !== 'Offline')} routePoints={routeResult?.points} /></section>
        <section className="card route-list-card"><div className="section-heading"><div><h2>Chọn điểm thu gom</h2><p>{selected.length} điểm đã chọn</p></div><button className="text-button" onClick={() => { clearRoute(); setSelected(candidates.map((bin) => bin.id)); }}>Chọn tất cả</button></div>
          <div className="route-candidates">{candidates.map((bin) => <label className="route-candidate" key={bin.id}><input type="checkbox" checked={selected.includes(bin.id)} onChange={() => toggle(bin.id)} /><span className="route-candidate-copy"><b>{bin.name}</b><small>{bin.address.split(',').slice(-2).join(',')}</small></span><b className={bin.fill >= 80 ? 'text-red' : 'text-amber'}>{bin.fill}%</b></label>)}</div>
          <div className="route-total"><span><small>{routeResult ? 'Quãng đường thực tế giữa các điểm' : 'Quãng đường'}</small><b>{routeResult?.distanceKm != null ? `${routeResult.distanceKm.toFixed(1)} km` : '—'}</b></span><span><small>Thời gian dự kiến</small><b>{routeResult?.durationMinutes != null ? `${routeResult.durationMinutes} phút` : routeResult ? 'Google Maps' : '—'}</b></span></div>
          {routeError && <p className="route-error" role="alert"><Icon name="error" />{routeError} Hãy kiểm tra kết nối Internet rồi thử lại.</p>}
          {routeResult
            ? <a className="button button-primary full-width route-google-link" href={routeResult.googleMapsUrl} target="_blank" rel="noopener noreferrer"><Icon name="directions" />Mở chỉ đường Google Maps</a>
            : <p className="route-service-note"><Icon name="info" />Chọn một điểm để đi thẳng; với nhiều điểm, OSRM tính tuyến trước khi mở Google Maps.</p>}
        </section>
      </div>
      {stops.length > 0 && <section className="card route-stop-card"><div className="section-heading"><div><h2>{routeResult ? (selectedBins.length === 1 ? 'Điểm đến' : 'Thứ tự thu gom') : 'Các điểm đã chọn'}</h2><p>Xác nhận sau khi hoàn tất thu gom tại từng điểm.</p></div></div><div className="route-stops">{stops.map(({ bin, distanceMeters }, index) => <div className="route-stop" key={bin.id}><span className="stop-number">{index + 1}</span><b>{bin.name}</b><span className="muted">{distanceMeters === null ? (routeResult ? (selectedBins.length === 1 ? 'Điểm đến' : `${bin.fill}% đầy`) : `${bin.fill}% đầy`) : `${Math.round(distanceMeters)} m`}</span><Button className="small-button" onClick={() => onCollect(bin)}>Xác nhận đã thu</Button></div>)}</div></section>}
    </>
  );
}

function ImageAnalysisPage() {
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imageSource, setImageSource] = useState('upload');
  const [previewUrl, setPreviewUrl] = useState('');
  const [result, setResult] = useState(null);
  const [lidCommandNotice, setLidCommandNotice] = useState(null);
  const [analysisError, setAnalysisError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking');
  const [modelInfo, setModelInfo] = useState(null);
  const [analysisMode, setAnalysisMode] = useState(TRAINED_ANALYSIS_MODE);
  const [calibration, setCalibration] = useState(() => ({ ...DEFAULT_ANALYSIS_CALIBRATION }));
  const [cameraStreamUrl, setCameraStreamUrl] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const checkApi = async () => {
    setApiStatus('checking');
    let responseReceived = false;
    try {
      const response = await fetch('/api/health');
      responseReceived = true;
      const health = await readApiResponse(response);
      setModelInfo(health);
      setAnalysisError('');
      setApiStatus('online');
    } catch (error) {
      setApiStatus(responseReceived ? 'error' : 'offline');
      setAnalysisError(error instanceof Error ? error.message : 'Không kết nối được API.');
    }
  };

  useEffect(() => {
    checkApi();
  }, []);

  useEffect(() => {
    if (!cameraOn || apiStatus !== 'online') return undefined;
    if (analysisMode === 'model' && !modelInfo?.modelLoaded) {
      setAnalysisError('Chưa có model đã huấn luyện để phân tích trực tiếp.');
      return undefined;
    }

    let active = true;
    let timeoutId;
    let requestController;
    const analyzeNextFrame = async () => {
      if (!active) return;
      let nextDelay = 125;
      try {
        const formData = new FormData();
        formData.append('source', 'server_camera');
        formData.append('mode', analysisMode);
        Object.entries(calibration).forEach(([key, value]) => formData.append(key, String(value)));
        requestController = new AbortController();
        const response = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
          signal: requestController.signal,
        });
        const payload = await readApiResponse(response);
        if (active) {
          setResult(payload);
          if (payload.lidOpenCommandSent) {
            setLidCommandNotice({ error: false, message: 'Đã gửi lệnh mở nắp đến ESP32.' });
          } else if (payload.lidOpenCommandError) {
            setLidCommandNotice({ error: true, message: payload.lidOpenCommandError });
          } else if (payload.labelCode !== 'MACH DIEN TU') {
            setLidCommandNotice(null);
          }
          setAnalysisError('');
          setModelInfo((current) => ({
            ...current,
            modelLoaded: payload.modelLoaded,
            modelAccuracy: payload.modelAccuracy,
          }));
        }
      } catch (error) {
        nextDelay = 500;
        if (active && error.name !== 'AbortError') {
          setAnalysisError(error instanceof Error ? error.message : 'Không phân tích được khung hình camera.');
        }
      } finally {
        requestController = null;
      }

      if (active) timeoutId = window.setTimeout(analyzeNextFrame, nextDelay);
    };

    setAnalysisError('');
    analyzeNextFrame();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      requestController?.abort();
    };
  }, [analysisMode, apiStatus, calibration, cameraOn, modelInfo?.modelLoaded]);

  const stopCamera = () => {
    setCameraOn(false);
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const response = await fetch('/api/camera/status');
      await readApiResponse(response);
      setCameraStreamUrl(`/api/camera/stream?t=${Date.now()}`);
      setImageFile(null);
      setPreviewUrl('');
      setResult(null);
      setCameraOn(true);
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : 'Không kết nối được webcam máy chủ.');
    }
  };

  const useImage = (file, source = 'upload') => {
    setAnalysisError('');
    setResult(null);
    setImageFile(null);
    setPreviewUrl('');
    setImageSource(source);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAnalysisError('Tệp đã chọn không phải định dạng ảnh.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setAnalysisError('Ảnh vượt quá giới hạn 10 MB.');
      return;
    }
    stopCamera();
    setCameraError('');
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const captureImage = async () => {
    try {
      const response = await fetch('/api/camera/frame');
      if (!response.ok) await readApiResponse(response);
      const blob = await response.blob();
      useImage(new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' }), 'camera');
      stopCamera();
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : 'Không chụp được ảnh từ camera.');
    }
  };

  const analyze = async () => {
    if (!imageFile) {
      setAnalysisError('Hãy tải ảnh lên hoặc chụp ảnh bằng camera trước.');
      return;
    }
    setAnalyzing(true);
    setAnalysisError('');
    setResult(null);
    setLidCommandNotice(null);
    try {
      const formData = new FormData();
      formData.append('image', imageFile);
      formData.append('source', imageSource);
      formData.append('mode', analysisMode);
      Object.entries(calibration).forEach(([key, value]) => formData.append(key, String(value)));
      const response = await fetch('/api/analyze', { method: 'POST', body: formData });
      const payload = await readApiResponse(response);
      setModelInfo((current) => ({
        ...current,
        modelLoaded: payload.modelLoaded,
        modelAccuracy: payload.modelAccuracy,
      }));
      setResult(payload);
      if (payload.lidOpenCommandSent) {
        setLidCommandNotice({ error: false, message: 'Đã gửi lệnh mở nắp đến ESP32.' });
      } else if (payload.lidOpenCommandError) {
        setLidCommandNotice({ error: true, message: payload.lidOpenCommandError });
      }
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : 'Không phân tích được ảnh.');
    } finally {
      setAnalyzing(false);
    }
  };

  const verdictClass = result?.labelCode === 'MACH DIEN TU'
    ? 'analysis-verdict-board'
    : result?.labelCode === 'CO THE LA MACH'
      ? 'analysis-verdict-maybe'
      : 'analysis-verdict-other';

  return (
    <>
      <PageIntro
        eyebrow="THỊ GIÁC MÁY TÍNH"
        title="Phân tích hình ảnh"
        description="Mặc định dùng model.json đã huấn luyện từ trang HTML cũ."
        action={<span className={`analysis-api-status analysis-api-${apiStatus}`}><i />{apiStatus === 'online' ? 'API đang hoạt động' : apiStatus === 'checking' ? 'Đang kiểm tra API' : apiStatus === 'error' ? 'API đang lỗi' : 'API chưa kết nối'}</span>}
      />
      <div className="analysis-layout">
        <section className="card analysis-input-card">
          <div className="section-heading">
            <div><h2>Ảnh cần phân tích</h2><p>Khung giữa ảnh được dùng làm vùng phân tích.</p></div>
            <span className="mini-select"><Icon name="center_focus_strong" />Vùng giữa 62%</span>
          </div>
          <div className="analysis-preview">
            {cameraOn && <img src={cameraStreamUrl} alt="Webcam máy chủ đang phát trực tiếp" onError={() => { setCameraOn(false); setCameraError('Mất kết nối với luồng webcam máy chủ.'); }} />}
            {!cameraOn && (previewUrl
              ? <img src={previewUrl} alt="Ảnh đã chọn để phân tích" />
              : <div className="analysis-empty"><Icon name="add_a_photo" /><b>Chưa có ảnh</b><span>Bật camera hoặc chọn ảnh từ thiết bị</span></div>)}
            <div className="analysis-focus-frame" aria-hidden="true" />
          </div>
          <div className="analysis-actions">
            {!cameraOn
              ? <Button variant="primary" onClick={startCamera}><Icon name="videocam" />Bật camera</Button>
              : <><Button onClick={captureImage}><Icon name="photo_camera" />Chụp ảnh</Button><Button onClick={stopCamera}><Icon name="videocam_off" />Dừng camera</Button></>}
            <Button onClick={() => fileInputRef.current?.click()}><Icon name="upload_file" />Tải ảnh lên</Button>
            <input ref={fileInputRef} className="sr-only" type="file" accept="image/*" onChange={(event) => useImage(event.target.files?.[0])} />
            {cameraOn
              ? <Button variant="primary" disabled><Icon name="sensors" />Phân tích trực tiếp</Button>
              : <Button variant="primary" onClick={analyze} disabled={!imageFile || analyzing || apiStatus !== 'online' || (analysisMode === 'model' && !modelInfo?.modelLoaded)}>
                <Icon name={analyzing ? 'progress_activity' : 'image_search'} />{analyzing ? 'Đang phân tích…' : 'Phân tích ảnh'}
              </Button>}
          </div>
          {cameraOn && apiStatus === 'online' && (analysisMode !== 'model' || modelInfo?.modelLoaded) && <p className="analysis-live-note" role="status"><Icon name="sensors" />Đang phân tích liên tục; kết quả được cập nhật trực tiếp.</p>}
          {(cameraError || analysisError) && <p className="analysis-error" role="alert"><Icon name="error" />{cameraError || analysisError}</p>}
          {(apiStatus === 'offline' || apiStatus === 'error') && <div className="analysis-api-help"><span>{apiStatus === 'offline' ? <>Không kết nối được Flask API. Khởi động <code>pc-camera\\run-api.bat</code>, rồi thử lại.</> : 'Đã kết nối được API nhưng máy chủ trả lỗi. Kiểm tra cửa sổ Flask để xem chi tiết lỗi.'}</span><button className="text-button" onClick={checkApi}>Thử lại</button></div>}
          {imageFile && <p className="analysis-file-note"><Icon name="image" />{imageFile.name} · {(imageFile.size / 1024).toFixed(0)} KB</p>}
        </section>

        <section className="card analysis-result-card">
          <div className="section-heading"><div><h2>Kết quả phân loại</h2><p>Chọn thuật toán HTML cũ hoặc model đã huấn luyện.</p></div></div>
          <div className="analysis-mode-switch" role="group" aria-label="Chế độ phân loại">
            <button type="button" className={analysisMode === 'legacy' ? 'analysis-mode-active' : ''} aria-pressed={analysisMode === 'legacy'} onClick={() => { setAnalysisMode('legacy'); setResult(null); }}>Giống HTML cũ</button>
            <button type="button" className={analysisMode === 'model' ? 'analysis-mode-active' : ''} aria-pressed={analysisMode === 'model'} disabled={!modelInfo?.modelLoaded} onClick={() => { setAnalysisMode('model'); setResult(null); }}>Model đã huấn luyện</button>
          </div>
          {result ? (
            <>
              <div className={`analysis-verdict ${verdictClass}`}><Icon name={result.labelCode === 'MACH DIEN TU' ? 'memory' : 'image'} /><span>{result.label}</span></div>
              {lidCommandNotice && <p className={lidCommandNotice.error ? 'analysis-error' : 'analysis-mode-note'} role={lidCommandNotice.error ? 'alert' : 'status'}><Icon name={lidCommandNotice.error ? 'error' : 'lock_open'} />{lidCommandNotice.message}</p>}
              <div className="analysis-score-line"><span>Điểm phân loại</span><b>{result.score.toFixed(1)}%</b></div>
              <div className="analysis-score-track"><i className={verdictClass} style={{ width: `${Math.min(100, Math.max(0, result.score))}%` }} /></div>
              {result.warning && <p className="analysis-warning"><Icon name="lightbulb" />{result.warning} — nên chụp ảnh rõ và đủ sáng.</p>}
              <div className="analysis-metrics">
                <div><span>Màu nền PCB</span><b>{result.metrics.pcbPercent.toFixed(1)}%</b></div>
                <div><span>Mảng đồng / chân vàng</span><b>{result.metrics.goldPercent.toFixed(1)}%</b></div>
                <div><span>Mật độ chi tiết</span><b>{result.metrics.detailPercent.toFixed(1)}%</b></div>
                <div><span>Độ sáng</span><b>{result.metrics.brightnessPercent.toFixed(0)}%</b></div>
                <div><span>Độ nét</span><b>{result.metrics.sharpness.toFixed(1)}</b></div>
                <div><span>Kích thước ảnh</span><b>{result.image.width} × {result.image.height}</b></div>
              </div>
              <p className="analysis-mode-note"><Icon name="psychology" />{result.mode === 'model'
                ? `Đang dùng model đã huấn luyện · HTML cũ: ${result.legacyScore.toFixed(1)}%`
                : `Đang dùng thuật toán HTML cũ${result.modelScore == null ? '' : ` · model đã học: ${result.modelScore.toFixed(1)}%`}`}</p>
            </>
          ) : (
            <div className="analysis-result-empty"><Icon name="analytics" /><b>Kết quả sẽ hiển thị tại đây</b><span>Chụp hoặc tải ảnh lên rồi chọn “Phân tích ảnh”.</span></div>
          )}
          <div className="analysis-model-card">
            <span className={`analysis-model-dot ${modelInfo?.modelLoaded ? 'is-ready' : ''}`} />
            <div><b>{modelInfo?.modelLoaded ? 'Model đã sẵn sàng' : 'Chưa nạp model'}</b><small>{modelInfo?.modelLoaded ? `Độ chính xác kiểm tra: ${modelInfo.modelAccuracy ?? '—'}%` : 'API sẽ dùng heuristic nếu không có model.'}</small></div>
          </div>
        </section>
      </div>
      <section className="card analysis-controls-card">
        <div className="section-heading"><div><h2>Hiệu chỉnh như HTML cũ</h2><p>Thay đổi trọng số hoặc ngưỡng rồi phân tích lại ảnh.</p></div></div>
        <div className="analysis-sliders">
          {[
            ['weightPcb', 'Trọng số màu PCB', 0, 1, 0.05],
            ['weightDetail', 'Trọng số chi tiết', 0, 1, 0.05],
            ['weightGold', 'Trọng số đồng / vàng', 0, 1, 0.05],
            ['thresholdMaybe', 'Ngưỡng “có thể là mạch”', 10, 80, 1],
            ['thresholdBoard', 'Ngưỡng “mạch điện tử”', 30, 95, 1],
          ].map(([key, label, min, max, step]) => (
            <label className="analysis-slider" key={key}>
              <span>{label}<b>{calibration[key]}{key.startsWith('threshold') ? '%' : ''}</b></span>
              <input type="range" min={min} max={max} step={step} value={calibration[key]} onChange={(event) => {
                const value = Number(event.target.value);
                setCalibration((current) => ({ ...current, [key]: value }));
                setResult(null);
              }} />
            </label>
          ))}
        </div>
      </section>
    </>
  );
}

function StatsPage() {
  return <><PageIntro eyebrow="DỮ LIỆU & PHÂN TÍCH" title="Thống kê hoạt động" description="Tổng hợp đóng góp của cộng đồng và hiệu quả thu gom." action={<Button><Icon name="download" />Xuất báo cáo</Button>} /><div className="metrics-grid"><Metric label="Lượt bỏ rác" value="1.284" note="trong 30 ngày qua" icon="south" /><Metric label="Khối lượng thu gom" value="2,48 tấn" note="tăng 12,4% so với tháng trước" icon="scale" tone="blue" /><Metric label="Tỷ lệ thiết bị online" value="94,2%" note="mục tiêu tháng: 95%" icon="sensors" tone="purple" /><Metric label="Điểm thưởng đã cấp" value="12.840" note="cho các đóng góp xanh" icon="redeem" tone="amber" /></div><div className="lower-grid"><section className="card"><div className="section-heading"><div><h2>Lượt gửi theo thời gian</h2><p>Dữ liệu 7 ngày gần nhất</p></div><span className="mini-select">7 ngày <Icon name="expand_more" /></span></div><Chart type="bars" /></section><section className="card"><div className="section-heading"><div><h2>Phân loại sự kiện</h2><p>Tổng quan lượt phát sinh</p></div></div><div className="donut-wrap"><div className="donut-chart"><strong>1,284</strong><small>tổng lượt</small></div><div className="donut-legend"><span><i className="legend-green" />Đã tiếp nhận <b>78%</b></span><span><i className="legend-amber" />Từ chối <b>14%</b></span><span><i className="legend-gray" />Lỗi thiết bị <b>8%</b></span></div></div></section></div></>;
}

function DevicesPage({ bins, setBins, onNotify, onSelect }) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const addDevice = (event) => {
    event.preventDefault();
    if (!name.trim() || !address.trim()) return;
    const index = bins.length + 1;
    const next = { id: `ebin-${String(index).padStart(2, '0')}`, name: name.trim(), address: address.trim(), lat: 16.06, lng: 108.2, fill: 0, status: 'Bình thường', x: 24 + index * 7, y: 43 + index * 3, image: initialBins[0].image, events: 0 };
    setBins((current) => [...current, next]);
    setName('');
    setAddress('');
    setShowForm(false);
    onNotify('Đã thêm thiết bị vào danh sách demo.');
  };
  return (
    <>
      <PageIntro eyebrow="THIẾT BỊ IOT" title="Quản lý thiết bị" description="Theo dõi tình trạng kết nối, mức đầy và cấu hình các thùng E-Bin." action={<Button variant="primary" onClick={() => setShowForm(!showForm)}><Icon name="add" />Thêm thiết bị</Button>} />
      {showForm && <form className="card add-device-form" onSubmit={addDevice}><div><label htmlFor="device-name">Tên thiết bị</label><input id="device-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Công viên A" required /></div><div><label htmlFor="device-address">Địa chỉ</label><input id="device-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Quận, thành phố" required /></div><Button variant="primary" type="submit">Lưu thiết bị</Button></form>}
      <div className="device-summary"><span><i className="legend-green" />Đang hoạt động <b>{bins.filter((bin) => bin.status !== 'Offline').length}</b></span><span><i className="legend-gray" />Offline <b>{bins.filter((bin) => bin.status === 'Offline').length}</b></span><span><i className="legend-red" />Cần thu gom <b>{bins.filter((bin) => bin.fill >= 80).length}</b></span></div>
      <section className="card table-card"><div className="table-toolbar"><div><h2>Danh sách thiết bị</h2><p>{bins.length} thiết bị được đăng ký</p></div><Button><Icon name="filter_list" />Lọc</Button></div><div className="table-scroll"><table><thead><tr><th>Thiết bị</th><th>Địa điểm</th><th>Mức đầy</th><th>Trạng thái</th><th>Lần cuối hoạt động</th><th /></tr></thead><tbody>{bins.map((bin) => <tr key={bin.id}><td><button className="device-name" onClick={() => onSelect(bin)}><span className="device-symbol"><Icon name="delete" /></span><span><b>{bin.id}</b><small>{bin.name}</small></span></button></td><td>{bin.address}</td><td><div className="table-fill"><span><i style={{ width: `${bin.fill}%` }} className={bin.fill >= 80 ? 'fill-red' : bin.fill >= 60 ? 'fill-amber' : ''} /></span><b>{bin.fill}%</b></div></td><td><Status tone={bin.status === 'Offline' ? 'gray' : bin.fill >= 80 ? 'red' : bin.fill >= 60 ? 'amber' : 'green'}>{bin.status}</Status></td><td>{bin.status === 'Offline' ? '25 phút trước' : 'Vừa xong'}</td><td><button className="icon-button" aria-label={`Mở ${bin.name}`} onClick={() => onSelect(bin)}><Icon name="arrow_outward" /></button></td></tr>)}</tbody></table></div></section>
    </>
  );
}

function UsersPage() {
  const [query, setQuery] = useState('');
  const filtered = members.filter((member) => `${member.name} ${member.email}`.toLowerCase().includes(query.toLowerCase()));
  return <><PageIntro eyebrow="CỘNG ĐỒNG E-BIN" title="Quản lý người dùng" description="Theo dõi thành viên và lịch sử đóng góp xanh." action={<Button><Icon name="download" />Xuất danh sách</Button>} /><div className="metrics-grid"><Metric label="Tổng thành viên" value="2.480" note="tài khoản đã đăng ký" icon="group" /><Metric label="Đã đóng góp" value="1.862" note="trong tháng này" icon="volunteer_activism" tone="blue" /><Metric label="Tổng lượt gửi" value="12.840" note="trên toàn hệ thống" icon="recycling" tone="purple" /></div><section className="card table-card"><div className="table-toolbar"><div><h2>Thành viên gần đây</h2><p>Thông tin hoạt động của người dùng</p></div><div className="search-control"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên hoặc email" /></div></div><div className="table-scroll"><table><thead><tr><th>Thành viên</th><th>Lượt đóng góp</th><th>Điểm thưởng</th><th>Hoạt động gần nhất</th><th /></tr></thead><tbody>{filtered.map((member) => <tr key={member.email}><td><div className="member-cell"><span className="user-avatar">{member.name.split(' ').slice(-2).map((part) => part[0]).join('')}</span><span><b>{member.name}</b><small>{member.email}</small></span></div></td><td>{member.contributions} lượt</td><td><b className="text-green">{member.points} điểm</b></td><td>{member.lastSeen}</td><td><button className="icon-button" aria-label="Xem người dùng"><Icon name="more_horiz" /></button></td></tr>)}</tbody></table></div></section></>;
}

function UseBinPage() {
  const [address, setAddress] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('address');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('idle');
  const [scanResult, setScanResult] = useState(null);
  const [modelStatus, setModelStatus] = useState('idle');
  const [modelAccuracy, setModelAccuracy] = useState(null);
  const [modelCheckAttempt, setModelCheckAttempt] = useState(0);
  const [cameraStreamUrl, setCameraStreamUrl] = useState('');
  const cameraRequestIdRef = useRef(0);
  const scanSucceeded = scanResult?.itemApproved && scanResult?.lidOpenCommandSent;

  useEffect(() => {
    if (step !== 'scan') return undefined;

    let active = true;
    const checkModel = async () => {
      setModelStatus('checking');
      try {
        const response = await fetch('/api/health');
        const health = await readApiResponse(response);
        if (!active) return;
        if (health.modelLoaded !== true) {
          setModelStatus('missing');
          setError('API chưa nạp model đã huấn luyện; để tránh sai kết quả, hệ thống không dùng heuristic thay thế.');
          return;
        }
        setModelAccuracy(health.modelAccuracy);
        setError('');
        setModelStatus('ready');
      } catch (modelError) {
        if (active) {
          setModelStatus('error');
          setError(modelError instanceof Error ? modelError.message : 'Không kiểm tra được model AI.');
        }
      }
    };

    checkModel();
    return () => {
      active = false;
    };
  }, [modelCheckAttempt, step]);

  const stopGuidedCamera = useCallback((nextStatus) => {
    cameraRequestIdRef.current += 1;
    if (nextStatus) setCameraStatus(nextStatus);
  }, []);

  const startGuidedCamera = useCallback(async () => {
    const requestId = cameraRequestIdRef.current + 1;
    cameraRequestIdRef.current = requestId;
    setCameraStatus('starting');
    setError('');
    try {
      const response = await fetch('/api/camera/status');
      await readApiResponse(response);
      if (requestId !== cameraRequestIdRef.current) return;
      setCameraStreamUrl(`/api/camera/stream?t=${Date.now()}`);
      if (requestId === cameraRequestIdRef.current) setCameraStatus('ready');
    } catch (cameraError) {
      if (requestId === cameraRequestIdRef.current) {
        setCameraStatus('error');
        setError(cameraError instanceof Error ? cameraError.message : 'Không kết nối được webcam máy chủ.');
      }
    }
  }, []);

  useEffect(() => {
    if (step !== 'scan') return undefined;
    startGuidedCamera();
    return () => stopGuidedCamera();
  }, [startGuidedCamera, step, stopGuidedCamera]);

  useEffect(() => {
    if (step !== 'scan' || cameraStatus !== 'ready' || modelStatus !== 'ready' || !sessionId) return undefined;

    let active = true;
    let timeoutId;
    let requestController;
    const analyzeNextFrame = async () => {
      if (!active) return;
      let nextDelay = 500;
      try {
        const formData = new FormData();
        formData.append('source', 'guided');
        formData.append('sessionId', sessionId);
        formData.append('mode', TRAINED_ANALYSIS_MODE);
        Object.entries(DEFAULT_ANALYSIS_CALIBRATION).forEach(([key, value]) => {
          formData.append(key, String(value));
        });
        requestController = new AbortController();
        const response = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
          signal: requestController.signal,
        });
        const payload = await readApiResponse(response);
        if (typeof payload.itemApproved !== 'boolean' || typeof payload.deviceCommandSent !== 'boolean') {
          throw new Error('API không trả về kết quả phân tích thùng hợp lệ.');
        }
        if (payload.mode !== TRAINED_ANALYSIS_MODE || payload.modelLoaded !== true) {
          throw new Error('API không phân tích bằng model đã huấn luyện.');
        }

        if (active) {
          setScanResult(payload);
          if (payload.itemApproved && payload.lidOpenCommandSent) {
            setError('');
            active = false;
            stopGuidedCamera('complete');
            return;
          }
          setError(payload.itemApproved
            ? payload.lidOpenCommandError || 'AI đã xác nhận vật nhưng chưa gửi được lệnh đến thùng.'
            : '');
        }
      } catch (analysisError) {
        nextDelay = 1000;
        if (active && analysisError.name !== 'AbortError') {
          setError(analysisError instanceof Error ? analysisError.message : 'Không phân tích được khung hình webcam.');
        }
      } finally {
        requestController = null;
      }

      if (active) timeoutId = window.setTimeout(analyzeNextFrame, nextDelay);
    };

    setError('');
    analyzeNextFrame();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      requestController?.abort();
    };
  }, [cameraStatus, modelStatus, sessionId, step, stopGuidedCamera]);

  const startSession = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/bin-sessions/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address }),
      });
      const payload = await readApiResponse(response);
      if (typeof payload.sessionId !== 'string' || !payload.sessionId) {
        throw new Error('API không trả về phiên sử dụng thùng hợp lệ.');
      }
      setSessionId(payload.sessionId);
      setStep('otp');
      setOtp('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể bắt đầu sử dụng thùng.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/bin-sessions/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, code: otp }),
      });
      const payload = await readApiResponse(response);
      if (payload.status !== 'awaiting_scan') {
        throw new Error('Thùng chưa sẵn sàng để quét. Vui lòng thử lại.');
      }
      setScanResult(null);
      setStep('scan');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể xác nhận OTP.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFlow = () => {
    setAddress('');
    setSessionId('');
    setOtp('');
    setError('');
    setScanResult(null);
    setStep('address');
  };

  return (
    <>
      <PageIntro eyebrow="SỬ DỤNG E-BIN" title="Dùng thùng tại chỗ" description="Xác nhận thùng bằng OTP trên màn hình OLED, sau đó quét vật cần bỏ." />
      <section className="card use-bin-card">
        <div className="use-bin-steps" aria-label="Các bước sử dụng">
          <span className={step === 'address' ? 'use-bin-step-active' : ''}><b>1</b> Địa chỉ</span>
          <span className={step === 'otp' ? 'use-bin-step-active' : ''}><b>2</b> Xác nhận OTP</span>
          <span className={step === 'scan' ? 'use-bin-step-active' : ''}><b>3</b> Quét vật</span>
        </div>
        {step === 'address' && (
          <form className="use-bin-form" onSubmit={startSession}>
            <label htmlFor="use-bin-address">Địa chỉ hoặc tên thùng bạn đang đứng</label>
            <input id="use-bin-address" value={address} onChange={(event) => setAddress(event.target.value)} maxLength={160} placeholder="Ví dụ: E-Bin công viên A, đường ..." required />
            <p className="use-bin-hint"><Icon name="info" />Địa chỉ được lưu cho phiên này. Lệnh sẽ gửi đến ESP32 đang kết nối với hệ thống.</p>
            <Button type="submit" variant="primary" disabled={isSubmitting}><Icon name="pin_drop" />{isSubmitting ? 'Đang gửi OTP...' : 'Gửi OTP đến thùng'}</Button>
          </form>
        )}
        {step === 'otp' && (
          <form className="use-bin-form" onSubmit={verifyOtp}>
            <div className="use-bin-instruction"><Icon name="pin_drop" /><span><b>Thùng: {address}</b><small>Nhập mã 6 số đang hiển thị trên màn hình OLED của thùng.</small></span></div>
            <label htmlFor="use-bin-otp">Mã OTP</label>
            <input id="use-bin-otp" className="use-bin-otp" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••" required />
            <Button type="submit" variant="primary" disabled={isSubmitting || otp.length !== 6}><Icon name="lock_open" />{isSubmitting ? 'Đang xác nhận...' : 'Xác nhận OTP'}</Button>
          </form>
        )}
        {step === 'scan' && (
          <section className="use-bin-camera-guide" aria-labelledby="use-bin-scan-title">
            <div className="use-bin-camera-guide-copy">
              <span className="use-bin-camera-guide-icon"><Icon name="center_focus_strong" /></span>
              <h2 id="use-bin-scan-title">Quét vật thể bằng webcam</h2>
              <p>Đưa vật cần bỏ vào giữa khung hình. AI sẽ tự phân tích liên tục và gửi lệnh mở nắp khi nhận diện đúng.</p>
            </div>
            {scanSucceeded ? (
              <div className="use-bin-scan-preview use-bin-scan-success" role="status">
                <Icon name="task_alt" />
                <b>Đã xác nhận đồ điện tử</b>
                <span>Đang chờ mở cửa. Hãy đưa tay vào vùng cảm biến để thùng mở nắp.</span>
              </div>
            ) : (
              <>
                <div className="use-bin-scan-preview">
                  {cameraStatus === 'ready' && <img src={cameraStreamUrl} alt="Webcam máy chủ đang quét vật thể" onError={() => { setCameraStatus('error'); setError('Mất kết nối với luồng webcam máy chủ.'); }} />}
                  {cameraStatus !== 'ready' && (
                    <div className="use-bin-scan-placeholder" role="status">
                      <Icon name={cameraStatus === 'error' ? 'videocam_off' : 'videocam'} />
                      <b>{cameraStatus === 'starting' ? 'Đang kết nối webcam máy chủ…' : cameraStatus === 'error' ? 'Webcam máy chủ chưa sẵn sàng' : 'Đã dừng webcam'}</b>
                    </div>
                  )}
                  <div className="use-bin-scan-focus" aria-hidden="true" />
                </div>
                <div className="use-bin-scan-actions">
                  {cameraStatus === 'error' && <Button onClick={startGuidedCamera}><Icon name="refresh" />Kết nối lại webcam máy chủ</Button>}
                  {cameraStatus === 'ready' && (
                    <p className="use-bin-scan-live-note" role="status">
                      <Icon name="sensors" />
                      {modelStatus === 'ready'
                        ? `Đang quét bằng model đã huấn luyện${modelAccuracy == null ? '' : ` · chính xác ${modelAccuracy}%`}.`
                        : modelStatus === 'checking'
                          ? 'Đang kiểm tra model đã huấn luyện…'
                          : 'Model chưa sẵn sàng để quét.'}
                    </p>
                  )}
                  {(modelStatus === 'missing' || modelStatus === 'error') && (
                    <Button onClick={() => setModelCheckAttempt((attempt) => attempt + 1)}><Icon name="refresh" />Kiểm tra lại model</Button>
                  )}
                </div>
              </>
            )}
            {scanResult && !scanSucceeded && (
              <div className={`use-bin-scan-result ${scanResult.itemApproved ? 'use-bin-scan-approved' : 'use-bin-scan-rejected'}`} role="status">
                <Icon name={scanResult.itemApproved ? 'task_alt' : 'highlight_off'} />
                <span>
                  <b>{scanResult.itemApproved ? 'Đã xác nhận vật điện tử' : 'Đang quét — vật chưa đạt điều kiện mở nắp'}</b>
                  <small>{scanResult.label} · Điểm phân tích {scanResult.score}%</small>
                  {scanResult.itemApproved && scanResult.lidOpenCommandSent && <small>Lệnh đã gửi đến ESP32. Hãy đưa tay vào vùng cảm biến để nắp mở.</small>}
                </span>
              </div>
            )}
            {error && <p className="use-bin-error" role="alert"><Icon name="error" />{error}</p>}
            <Button className="use-bin-reset" onClick={resetFlow}><Icon name="restart_alt" />Bắt đầu lại</Button>
          </section>
        )}
        {error && step !== 'scan' && <p className="use-bin-error" role="alert"><Icon name="error" />{error}</p>}
        {step !== 'address' && step !== 'scan' && <Button className="use-bin-reset" onClick={resetFlow}><Icon name="restart_alt" />Bắt đầu lại</Button>}
      </section>
    </>
  );
}

function CollectorAccessPage({ bins }) {
  const [binId, setBinId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('select');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpSkippedForTest, setOtpSkippedForTest] = useState(false);
  const selectedBin = bins.find((bin) => bin.id === binId);

  const startSession = async (bin) => {
    if (isSubmitting || !bin) return;
    setIsSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/bin-sessions/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'collector',
          binId: bin.id,
          address: bin.address,
        }),
      });
      const payload = await readApiResponse(response);
      if (typeof payload.sessionId !== 'string' || !payload.sessionId) {
        throw new Error('API không trả về phiên thu gom hợp lệ.');
      }
      setBinId(bin.id);
      setSessionId(payload.sessionId);
      setOtp('');
      setOtpSkippedForTest(false);
      setStep('otp');
    } catch (requestError) {
      setBinId('');
      setError(requestError instanceof Error ? requestError.message : 'Không thể bắt đầu thu gom.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/bin-sessions/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, code: otp }),
      });
      const payload = await readApiResponse(response);
      if (payload.status !== 'awaiting_rfid') {
        throw new Error('Thùng chưa sẵn sàng quét thẻ RFID. Vui lòng thử lại.');
      }
      setStep('rfid');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể xác nhận OTP.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const skipOtpForTest = async () => {
    if (isSubmitting || !sessionId) return;
    setIsSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/bin-sessions/skip-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const payload = await readApiResponse(response);
      if (payload.status !== 'awaiting_rfid' || payload.bypassed !== true) {
        throw new Error('Không thể bỏ qua OTP để kiểm thử quét thẻ.');
      }
      setOtpSkippedForTest(true);
      setStep('rfid');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể bỏ qua OTP.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFlow = () => {
    setSessionId('');
    setOtp('');
    setOtpSkippedForTest(false);
    setError('');
    setStep('select');
  };

  return (
    <>
      <PageIntro
        eyebrow="DÀNH CHO ĐƠN VỊ THU GOM"
        title="Mở thùng thu gom điện tử"
        description="Chọn đúng vị trí thùng, xác nhận OTP trên OLED rồi quét thẻ RFID đã đăng ký để mở nắp."
      />
      <section className="card use-bin-card">
        <div className="use-bin-steps" aria-label="Các bước thu gom">
          <span className={step === 'select' ? 'use-bin-step-active' : ''}><b>1</b> Chọn thùng</span>
          <span className={step === 'otp' ? 'use-bin-step-active' : ''}><b>2</b> Xác nhận OTP</span>
          <span className={step === 'rfid' ? 'use-bin-step-active' : ''}><b>3</b> Quét thẻ RFID</span>
        </div>
        {step === 'select' && (
          <div className="use-bin-form">
            <label htmlFor="collector-bin">Vị trí thùng cần thu gom</label>
            <select
              id="collector-bin"
              value={binId}
              onChange={(event) => {
                const bin = bins.find((item) => item.id === event.target.value);
                setBinId(event.target.value);
                if (bin) startSession(bin);
              }}
              disabled={isSubmitting}
              required
            >
              <option value="" disabled>Chọn thùng trên bản đồ</option>
              {bins.map((bin) => (
                <option key={bin.id} value={bin.id}>{bin.id} — {bin.name} · {bin.address}</option>
              ))}
            </select>
            <p className="use-bin-hint"><Icon name="info" />Chọn thùng để tạo phiên và gửi OTP tới OLED ESP_1.</p>
            {isSubmitting && <p className="use-bin-hint">Đang kết nối với thùng...</p>}
          </div>
        )}
        {step === 'otp' && selectedBin && (
          <form className="use-bin-form" onSubmit={verifyOtp}>
            <div className="use-bin-instruction">
              <Icon name="pin_drop" />
              <span>
                <b>{selectedBin.id} · {selectedBin.name}</b>
                <small>Nhập mã 6 số đang hiển thị trên OLED của ESP_1.</small>
              </span>
            </div>
            <label htmlFor="collector-otp">Mã OTP</label>
            <input
              id="collector-otp"
              className="use-bin-otp"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              required
            />
            <Button type="submit" variant="primary" disabled={isSubmitting || otp.length !== 6}>
              <Icon name="lock_open" />{isSubmitting ? 'Đang xác nhận...' : 'Xác nhận OTP'}
            </Button>
            <Button
              type="button"
              className="use-bin-reset"
              onClick={skipOtpForTest}
              disabled={isSubmitting}
            >
              <Icon name="science" />{isSubmitting ? 'Đang bật chế độ test...' : 'Bỏ qua OTP (test quét thẻ)'}
            </Button>
          </form>
        )}
        {step === 'rfid' && selectedBin && (
          <section className="use-bin-camera-guide" aria-labelledby="collector-rfid-title">
            <span className="use-bin-camera-guide-icon"><Icon name="nfc" /></span>
            <h2 id="collector-rfid-title">Đang chờ thẻ RFID hợp lệ</h2>
            <p>
              {otpSkippedForTest ? 'Đã bỏ qua OTP ở chế độ kiểm thử' : 'OTP đã được xác nhận'}
              {' '}cho {selectedBin.id} · {selectedBin.name}. ESP_2 chỉ mở nắp khi đọc đúng thẻ đã cấu hình.
            </p>
            <Button className="use-bin-reset" onClick={resetFlow}><Icon name="restart_alt" />Kết thúc phiên</Button>
          </section>
        )}
        {error && <p className="use-bin-error" role="alert"><Icon name="error" />{error}</p>}
        {step !== 'select' && step !== 'rfid' && (
          <Button className="use-bin-reset" onClick={resetFlow}><Icon name="restart_alt" />Bắt đầu lại</Button>
        )}
      </section>
    </>
  );
}

function LeaderboardPage({ isDemo }) {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (isDemo) {
      setUsers([...members].sort((a, b) => b.points - a.points));
      setError('');
      setIsLoading(false);
      return () => { active = false; };
    }

    setIsLoading(true);
    setError('');
    fetch('/api/leaderboard', { headers: { Accept: 'application/json' } })
      .then(readApiResponse)
      .then((result) => {
        if (!Array.isArray(result.users) || result.users.some((entry) => (
          !entry
          || typeof entry.name !== 'string'
          || typeof entry.points !== 'number'
          || typeof entry.contributions !== 'number'
        ))) {
          throw new Error('API không trả về danh sách xếp hạng hợp lệ.');
        }
        if (active) setUsers(result.users);
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Không thể tải bảng xếp hạng.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, [isDemo]);

  const sortedUsers = [...users].sort((a, b) => b.points - a.points);
  const formatPoints = (points) => new Intl.NumberFormat('vi-VN').format(points);
  const podium = [sortedUsers[1], sortedUsers[0], sortedUsers[2]];

  return (
    <>
      <PageIntro eyebrow="CỘNG ĐỒNG E-BIN" title="Bảng xếp hạng" description="Vinh danh những thành viên tích cực đóng góp điểm xanh cho cộng đồng." />
      {isDemo && <div className="leaderboard-demo-note"><Icon name="info" />Dữ liệu minh họa dành cho chế độ demo.</div>}
      {isLoading ? (
        <div className="card empty-state"><Icon name="hourglass_top" /><b>Đang tải bảng xếp hạng</b></div>
      ) : error ? (
        <div className="card empty-state leaderboard-error"><Icon name="error_outline" /><b>Không thể tải bảng xếp hạng</b><span>{error}</span></div>
      ) : sortedUsers.length === 0 ? (
        <div className="card empty-state"><Icon name="emoji_events" /><b>Chưa có thành viên xếp hạng</b><span>Điểm đóng góp sẽ được hiển thị tại đây.</span></div>
      ) : (
        <>
          <section className="leaderboard-podium" aria-label="Ba thành viên dẫn đầu">
            {podium.map((member, index) => member && (
              <article className={`card podium-card podium-place-${index === 0 ? 2 : index === 1 ? 1 : 3}`} key={member.name}>
                <span className="podium-medal"><Icon name={index === 1 ? 'emoji_events' : 'workspace_premium'} /></span>
                <span className="podium-rank">HẠNG {index === 0 ? 2 : index === 1 ? 1 : 3}</span>
                <span className="podium-avatar">{member.name.split(' ').slice(-2).map((part) => part[0]).join('')}</span>
                <b className="podium-name">{member.name}</b>
                <strong>{formatPoints(member.points)} <small>điểm</small></strong>
                <span className="podium-contributions"><Icon name="recycling" />{member.contributions} lượt</span>
              </article>
            ))}
          </section>
          <section className="card table-card leaderboard-table-card">
            <div className="table-toolbar"><div><h2>Thành viên tích cực</h2><p>{sortedUsers.length} thành viên · Xếp theo tổng điểm</p></div><span className="leaderboard-total"><Icon name="group" />{sortedUsers.length}</span></div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Hạng</th><th>Thành viên</th><th>Lượt đóng góp</th><th>Điểm thưởng</th></tr></thead>
                <tbody>{sortedUsers.map((member, index) => (
                  <tr key={`${member.name}-${index}`} className={index < 3 ? 'leaderboard-top-row' : ''}>
                    <td><span className={`leaderboard-position ${index < 3 ? `leaderboard-position-${index + 1}` : ''}`}>{String(index + 1).padStart(2, '0')}</span></td>
                    <td><div className="member-cell"><span className="user-avatar">{member.name.split(' ').slice(-2).map((part) => part[0]).join('')}</span><b>{member.name}</b></div></td>
                    <td>{formatPoints(member.contributions)} lượt</td>
                    <td><b className="text-green leaderboard-points">{formatPoints(member.points)} điểm</b></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <ol className="leaderboard-mobile-list" aria-label="Bảng xếp hạng thành viên">
              {sortedUsers.map((member, index) => (
                <li className="leaderboard-mobile-row" key={`mobile-${member.name}-${index}`}>
                  <span className={`leaderboard-position ${index < 3 ? `leaderboard-position-${index + 1}` : ''}`}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="leaderboard-mobile-member">
                    <span className="user-avatar">{member.name.split(' ').slice(-2).map((part) => part[0]).join('')}</span>
                    <span>
                      <b>{member.name}</b>
                      <small><Icon name="recycling" />{formatPoints(member.contributions)} lượt đóng góp</small>
                    </span>
                  </div>
                  <strong className="leaderboard-mobile-points">
                    {formatPoints(member.points)}
                    <small>điểm</small>
                  </strong>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </>
  );
}

function CollectorsPage({ collectors, setCollectors, onNotify }) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const addCollector = (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    setCollectors((current) => [...current, { name: name.trim(), area: 'Đà Nẵng', status: 'Đang hoạt động', bins: 0 }]);
    setName('');
    setShowForm(false);
    onNotify('Đã thêm đơn vị thu gom demo.');
  };
  return <><PageIntro eyebrow="ĐỐI TÁC VẬN HÀNH" title="Đơn vị thu gom" description="Quản lý đối tác và khu vực phụ trách thu gom." action={<Button variant="primary" onClick={() => setShowForm(!showForm)}><Icon name="add" />Thêm đơn vị</Button>} />{showForm && <form className="card add-device-form" onSubmit={addCollector}><div><label htmlFor="collector-name">Tên đơn vị</label><input id="collector-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nhập tên đơn vị thu gom" required /></div><Button variant="primary" type="submit">Lưu đơn vị</Button></form>}<section className="card table-card"><div className="table-toolbar"><div><h2>Đối tác thu gom</h2><p>{collectors.length} đơn vị trong hệ thống</p></div></div><div className="table-scroll"><table><thead><tr><th>Đơn vị</th><th>Khu vực hoạt động</th><th>Thiết bị phụ trách</th><th>Trạng thái</th><th /></tr></thead><tbody>{collectors.map((collector) => <tr key={collector.name}><td><div className="member-cell"><span className="collector-symbol"><Icon name="local_shipping" /></span><b>{collector.name}</b></div></td><td>{collector.area}</td><td>{collector.bins} thùng</td><td><Status tone={collector.status === 'Đang hoạt động' ? 'green' : 'gray'}>{collector.status}</Status></td><td><button className="icon-button" aria-label="Tùy chọn"><Icon name="more_horiz" /></button></td></tr>)}</tbody></table></div></section></>;
}

function FindPage({ bins, search, setSearch, statusFilter, setStatusFilter, onSelect }) {
  return (
    <>
      <PageIntro eyebrow="GỬI ĐỒ CŨ · GÓP ĐIỀU XANH" title="Tìm điểm thu gom gần bạn." description="Tìm nơi tiếp nhận đồ điện tử cũ và xem thông tin trước khi ghé thăm." action={<Button><Icon name="my_location" />Vị trí của tôi</Button>} />
      <div className="finder-toolbar card"><label className="search-control finder-search"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm theo tên địa điểm hoặc địa chỉ..." /></label><label className="finder-status"><span>Trạng thái</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>Tất cả</option><option>Đang tiếp nhận</option><option>Đầy</option><option>Offline</option></select></label><span className="finder-count"><Icon name="location_on" />{bins.length} điểm gần bạn</span></div>
      <div className="collection-grid">{bins.map((bin) => <article className="card collection-card" key={bin.id}><div className="collection-image"><img src={bin.image} alt={bin.name} /><span className="image-label"><Icon name="recycling" />Điểm thu gom E-Bin</span></div><div className="collection-content"><div className="collection-meta"><Status tone={bin.status === 'Offline' ? 'gray' : bin.status === 'Đầy' ? 'amber' : 'green'}>{bin.status === 'Bình thường' || bin.status === 'Gần đầy' ? 'Đang tiếp nhận' : bin.status}</Status><span><Icon name="near_me" />{(1.2 + bin.events * 0.13).toFixed(1)} km</span></div><h2>{bin.name}</h2><p><Icon name="location_on" />{bin.address}</p><div className="collection-actions"><Button onClick={() => onSelect(bin)}>Chi tiết</Button><a className="button button-primary" href={`https://www.google.com/maps/dir/?api=1&destination=${bin.lat},${bin.lng}`} target="_blank" rel="noreferrer"><Icon name="directions" />Chỉ đường</a></div></div></article>)}</div>
      {bins.length === 0 && <div className="card empty-state"><Icon name="search_off" /><b>Không tìm thấy điểm thu gom</b><span>Thử thay đổi từ khóa hoặc trạng thái lọc.</span></div>}
    </>
  );
}

function BinQuickView({ bin, role, onClose, onOpen }) {
  return <div className="quick-view-backdrop" onClick={onClose}><aside className="quick-view" onClick={(event) => event.stopPropagation()}><button className="icon-button quick-close" aria-label="Đóng" onClick={onClose}><Icon name="close" /></button><div className="quick-device-icon"><Icon name="delete" /></div><span className="eyebrow">{bin.id}</span><h2>{bin.name}</h2><p className="muted"><Icon name="location_on" />{bin.address}</p><div className="quick-fill"><div className="quick-fill-head"><b>Mức đầy hiện tại</b><strong className={bin.fill >= 80 ? 'text-red' : bin.fill >= 60 ? 'text-amber' : 'text-green'}>{bin.fill}%</strong></div><span><i style={{ width: `${bin.fill}%` }} className={bin.fill >= 80 ? 'fill-red' : bin.fill >= 60 ? 'fill-amber' : ''} /></span></div><div className="quick-facts"><span>Trạng thái</span><Status tone={bin.status === 'Offline' ? 'gray' : bin.fill >= 80 ? 'red' : bin.fill >= 60 ? 'amber' : 'green'}>{bin.status}</Status><span>Tọa độ GPS</span><b>{bin.lat.toFixed(4)}, {bin.lng.toFixed(4)}</b><span>Tổng lượt gửi</span><b>{bin.events} lượt</b></div><Button variant="primary" className="full-width" onClick={onOpen}>{role === 'user' ? 'Xem điểm thu gom' : 'Xem chi tiết thiết bị'} <Icon name="arrow_forward" /></Button></aside></div>;
}

const detailWasteHistory = [
  ['23:09:03 10/12/2026', 'Bỏ rác điện tử'],
  ['06:43:46 10/12/2026', 'Bỏ rác điện tử'],
  ['01:37:40 10/12/2026', 'Từ chối (không phải rác điện tử)'],
  ['00:44:54 10/12/2026', 'Bỏ rác điện tử'],
  ['00:36:17 10/12/2026', 'Bỏ rác điện tử'],
  ['18:15:12 9/12/2026', 'Bỏ rác điện tử'],
  ['14:40:01 9/12/2026', 'Bỏ rác điện tử'],
  ['12:34:08 9/12/2026', 'Bỏ rác điện tử'],
];

const detailCollectionHistory = [
  ['10:34:57 23/11/2026', '19.6 kg', 'Đơn vị Môi trường ĐN'],
  ['10:34:57 9/11/2026', '12.4 kg', 'Đơn vị Môi trường ĐN'],
];

function BinFillChart({ range, readings, chartId }) {
  const isWeek = range === '7 ngày';
  const cutoff = Date.now() - (isWeek ? 7 : 1) * 24 * 60 * 60 * 1000;
  const visibleReadings = readings.filter((reading) => new Date(reading.timestamp).getTime() >= cutoff);
  if (!visibleReadings.length) {
    return <p className="bin-no-history">Chưa có dữ liệu trong khoảng thời gian này.</p>;
  }
  const sourceValues = visibleReadings.map((reading) => reading.fillPercent);
  const labels = visibleReadings.map((reading) => new Intl.DateTimeFormat('vi-VN', isWeek
    ? { day: '2-digit', month: '2-digit' }
    : { hour: '2-digit', minute: '2-digit' }).format(new Date(reading.timestamp)));
  const tickIndexes = sourceValues.map((_, index) => index)
    .filter((index) => index % Math.max(1, Math.ceil(sourceValues.length / 8)) === 0);
  const left = 34;
  const right = 704;
  const top = 14;
  const bottom = 164;
  const points = sourceValues.map((value, index) => {
    const x = left + (index / Math.max(1, sourceValues.length - 1)) * (right - left);
    const y = bottom - (value / 100) * (bottom - top);
    return { x, y };
  });
  const linePoints = points.map(({ x, y }) => `${x},${y}`).join(' ');

  return (
    <div className="bin-chart-wrap">
      <div className="bin-chart-y-labels" aria-hidden="true">
        {[100, 80, 60, 40, 20, 0].map((value) => <span key={value}>{value}</span>)}
      </div>
      <svg className="bin-fill-chart" viewBox="0 0 720 190" role="img" aria-label={`Biểu đồ mức đầy trong ${range}`}>
        <defs>
          <linearGradient id={`bin-fill-gradient-${chartId}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#239b75" stopOpacity=".2" />
            <stop offset="100%" stopColor="#239b75" stopOpacity=".04" />
          </linearGradient>
        </defs>
        {[0, 20, 40, 60, 80, 100].map((value) => {
          const y = bottom - (value / 100) * (bottom - top);
          return <line key={value} x1={left} x2={right} y1={y} y2={y} className="bin-chart-grid" />;
        })}
        <polygon points={`${left},${bottom} ${linePoints} ${right},${bottom}`} fill={`url(#bin-fill-gradient-${chartId})`} />
        <polyline points={linePoints} className="bin-chart-line" />
        {points.map(({ x, y }, index) => <circle key={index} cx={x} cy={y} r="2.5" className="bin-chart-dot" />)}
        {tickIndexes.map((index, tick) => (
          <text key={`${index}-${labels[tick]}`} x={points[index].x} y="184" textAnchor="middle" className="bin-chart-label">
            {labels[tick]}
          </text>
        ))}
      </svg>
    </div>
  );
}

function BinCompartmentMeter({ title, source, fill, variant }) {
  const safeFill = typeof fill === 'number' ? Math.min(100, Math.max(0, fill)) : null;
  const tone = safeFill >= 85 ? 'red' : safeFill >= 60 ? 'amber' : 'green';

  return (
    <div className={`bin-compartment-meter bin-compartment-${variant}`}>
      <div className="bin-compartment-meter-heading">
        <strong>{title}</strong>
        <span>{source}</span>
      </div>
      <div className="bin-compartment-meter-reading">
        <strong className={`text-${tone}`}>
          {safeFill === null ? '—' : `${Math.round(safeFill)}%`}
        </strong>
        <span>{safeFill === null ? 'Chưa có dữ liệu' : 'Mức đầy hiện tại'}</span>
      </div>
      <div
        className={`bin-compartment-track text-${tone}`}
        role="progressbar"
        aria-label={`Mức đầy ${title}`}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={safeFill ?? undefined}
        aria-valuetext={safeFill === null ? 'Chưa có dữ liệu' : `${Math.round(safeFill)}%`}
      >
        <span style={{ width: `${safeFill ?? 0}%` }} />
      </div>
    </div>
  );
}

function BinPage({ bin, onBack, onCollect, onTelemetry }) {
  const [range, setRange] = useState('24 giờ');
  const [buzzerOn, setBuzzerOn] = useState(false);
  const [telemetry, setTelemetry] = useState(null);
  const [telemetryError, setTelemetryError] = useState('');
  const fillPercent = telemetry?.fillPercent;
  const oldBatteryFill = telemetry?.oldBatteryFillPercent !== undefined
    ? telemetry.oldBatteryFillPercent
    : fillPercent;
  const electronicCircuitFill = telemetry?.electronicCircuitFillPercent ?? null;
  const oldBatteryHistory = telemetry?.oldBatteryHistory ?? telemetry?.history ?? [];
  const electronicCircuitHistory = telemetry?.electronicCircuitHistory ?? [];

  useEffect(() => {
    let active = true;
    let timer;
    const pollTelemetry = async () => {
      try {
        const response = await fetch('/api/telemetry');
        if (response.status === 503) {
          if (active) {
            setTelemetry(null);
            const result = await response.json();
            setTelemetryError(result.error || 'Chưa nhận dữ liệu từ ESP32.');
          }
        } else if (response.status === 404) {
          throw new Error('API đang chạy bản cũ hoặc chưa có endpoint /api/telemetry. Hãy khởi động lại API.');
        } else {
          if (!response.ok) throw new Error(`Lỗi API (${response.status}).`);
          const latest = await response.json();
          if (active) {
            setTelemetry(latest);
            let connectionError = '';
            if (!latest.online) {
              connectionError = 'Thiết bị đã mất kết nối.';
            } else if (latest.controlOnline === false) {
              connectionError = 'ESP32 điều khiển nắp đã mất kết nối.';
            } else if (latest.sensorOnline === false) {
              connectionError = 'Cảm biến mức rác đã mất kết nối.';
            }
            setTelemetryError(connectionError);
            onTelemetry(latest);
          }
        }
      } catch (error) {
        if (active) setTelemetryError(error.message || 'Không thể kết nối API thiết bị.');
      } finally {
        if (active) timer = window.setTimeout(pollTelemetry, 2000);
      }
    };
    pollTelemetry();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [bin.id, onTelemetry]);

  return (
    <>
      <button className="back-button" onClick={onBack}><Icon name="arrow_back" />Quay lại</button>
      <div className="bin-detail-heading">
        <div className="bin-detail-title">
          <h1>{bin.name}</h1>
          <span className="bin-id-tag">{bin.id}</span>
          <span className={`bin-recent-tag ${!telemetry?.online ? 'is-offline' : ''}`}>
            <i />{telemetry?.online ? 'Đang kết nối' : 'Ngoại tuyến'}
          </span>
        </div>
        <p><Icon name="location_on" />{bin.address}</p>
      </div>

      <div className="bin-detail-grid">
        <section className="card bin-history-card">
          <div className="section-heading">
            <div><h2>Lịch sử mức đầy theo ngăn</h2><p>Theo dõi riêng từng cảm biến</p></div>
            <div className="segmented-control bin-range-control" role="group" aria-label="Khoảng thời gian biểu đồ">
              {['24 giờ', '7 ngày'].map((option) => (
                <button key={option} className={range === option ? 'selected' : ''} aria-pressed={range === option} onClick={() => setRange(option)}>
                  {option}
                </button>
              ))}
            </div>
          </div>
          <div className="bin-history-series">
            <div>
              <h3>Ngăn pin cũ</h3>
              {oldBatteryHistory.length
                ? <BinFillChart chartId="old-battery" range={range} readings={oldBatteryHistory} />
                : <p className="bin-no-history">Chưa có lịch sử cảm biến ngăn pin cũ.</p>}
            </div>
            <div>
              <h3>Ngăn mạch điện tử</h3>
              {electronicCircuitHistory.length
                ? <BinFillChart chartId="electronic-circuit" range={range} readings={electronicCircuitHistory} />
                : <p className="bin-no-history">Chưa có lịch sử cảm biến ngăn mạch điện tử.</p>}
            </div>
          </div>
        </section>

        <section className="card bin-control-card">
          <div className="bin-live-summary">
            <div className="bin-compartment-meters">
              <BinCompartmentMeter
                title="Ngăn pin cũ"
                source="ESP32 chính · GPIO 32/33"
                fill={oldBatteryFill}
                variant="battery"
              />
              <BinCompartmentMeter
                title="Ngăn mạch điện tử"
                source="ESP32 thứ hai · GPIO 5/18"
                fill={electronicCircuitFill}
                variant="circuit"
              />
            </div>
            <div className="bin-live-copy">
              <span>RSSI {telemetry ? `${telemetry.rssi} dBm` : '—'} · nắp: {telemetry ? (telemetry.lidOpen ? 'mở' : 'đóng') : 'chưa có dữ liệu'}</span>
              <span>Online lần cuối: {telemetry?.lastSeen ? new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(telemetry.lastSeen)) : 'chưa kết nối'}</span>
              <span>Tổng lượt bỏ rác (thiết bị báo): {bin.events}</span>
            </div>
          </div>
          {telemetryError && <p className="bin-telemetry-error" role="status">{telemetryError}</p>}
          <div className="bin-buzzer-row">
            <span>Còi báo động</span>
            <button
              type="button"
              className={`bin-switch ${buzzerOn ? 'is-on' : ''}`}
              role="switch"
              aria-checked={buzzerOn}
              aria-label="Bật hoặc tắt còi báo động"
              onClick={() => {
                setBuzzerOn((current) => !current);
              }}
            ><i /></button>
          </div>
          <Button className="bin-collect-button" onClick={() => { setBuzzerOn(false); onCollect(bin); }}>
            Đánh dấu đã thu gom
          </Button>
        </section>
      </div>

      <div className="bin-detail-history-grid">
        <section className="card bin-detail-table-card">
          <h2>Lịch sử bỏ rác</h2>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Thời gian</th><th>Sự kiện</th></tr></thead>
              <tbody>
                {detailWasteHistory.map(([time, event]) => <tr key={`${time}-${event}`}><td>{time}</td><td>{event}</td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card bin-detail-table-card">
          <h2>Lần thu gom gần nhất</h2>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Thời gian</th><th>Khối lượng</th><th>Người thu</th></tr></thead>
              <tbody>
                {detailCollectionHistory.map(([time, weight, collector]) => (
                  <tr key={time}><td>{time}</td><td>{weight}</td><td>{collector}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

function PlacePage({ bin, onBack, onNotify }) {
  return <><button className="back-button" onClick={onBack}><Icon name="arrow_back" />Quay lại danh sách</button><div className="place-detail"><img src={bin.image} alt={bin.name} /><div className="place-info"><span className="eyebrow">ĐIỂM THU GOM E-BIN</span><h1>{bin.name}</h1><Status tone={bin.status === 'Offline' ? 'gray' : bin.status === 'Đầy' ? 'amber' : 'green'}>{bin.status === 'Bình thường' || bin.status === 'Gần đầy' ? 'Đang tiếp nhận' : bin.status}</Status><p><Icon name="location_on" />{bin.address}</p><p><Icon name="near_me" />Đà Nẵng · {(1.2 + bin.events * 0.13).toFixed(1)} km từ vị trí của bạn</p><div className="place-buttons"><Button variant="primary" disabled={bin.status === 'Offline' || bin.status === 'Đầy'} onClick={() => onNotify('Đã ghi nhận xác nhận gửi đồ trong giao diện demo.')}>Xác nhận đã gửi đồ <Icon name="check_circle" /></Button><a className="button" href={`https://www.google.com/maps/dir/?api=1&destination=${bin.lat},${bin.lng}`} target="_blank" rel="noreferrer"><Icon name="directions" />Chỉ đường</a></div><span className="place-note"><Icon name="info" />Dữ liệu xác nhận chưa được lưu lên máy chủ.</span></div></div></>;
}

function ProfilePage({ tab, setTab, onNotify }) {
  const [points, setPoints] = useState(240);
  const [selectedReward, setSelectedReward] = useState(null);
  const tabs = ['Đổi quà', 'Lịch sử đóng góp', 'Thông tin cá nhân'];
  useEffect(() => {
    if (!selectedReward) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedReward(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedReward]);

  return <>
    <PageIntro eyebrow="TÀI KHOẢN CÁ NHÂN" title="Hồ sơ của tôi" description="Theo dõi đóng góp và đổi điểm thưởng cho hành động xanh." />
    <div className="profile-layout">
      <aside className="card profile-card">
        <span className="profile-avatar-large">MA</span>
        <h2>Nguyễn Minh Anh</h2>
        <p>Thành viên từ tháng 3, 2025</p>
        <Status>Thành viên tích cực</Status>
        <div className="profile-side-info">
          <span><Icon name="mail" />minhanh@example.com</span>
          <span><Icon name="location_on" />Đà Nẵng, Việt Nam</span>
        </div>
      </aside>
      <section className="profile-main">
        <div className="points-banner card">
          <div>
            <span className="eyebrow">ĐIỂM THƯỞNG CỦA BẠN</span>
            <strong>{points}<small> điểm</small></strong>
            <p><Icon name="trending_up" />Tuyệt vời! Bạn đang góp phần tạo nên thành phố xanh.</p>
          </div>
          <div className="points-decoration"><Icon name="redeem" /></div>
        </div>
        <div className="profile-tabs">
          {tabs.map((item) => <button className={tab === item ? 'tab-active' : ''} key={item} onClick={() => setTab(item)}>{item}</button>)}
        </div>
        {tab === 'Đổi quà' ? <div className="gift-grid">
          {rewards.map((reward) => <article className="card gift-card" key={reward.name}>
            <button
              type="button"
              className="gift-image-button"
              aria-label={`Phóng to ảnh: ${reward.name}`}
              onClick={() => setSelectedReward(reward)}
            >
              <img src={reward.image} alt={reward.imageAlt} />
            </button>
            <h3>{reward.name}</h3>
            <p>Phần quà xanh dành cho bạn</p>
            <div className="gift-cost"><b>{reward.points}</b> điểm</div>
            <Button disabled={points < reward.points} variant={points >= reward.points ? 'primary' : ''} onClick={() => { setPoints((value) => value - reward.points); onNotify(`Đã đổi ${reward.name} (demo).`); }}>{points >= reward.points ? 'Đổi quà' : 'Chưa đủ điểm'}</Button>
          </article>)}
        </div> : tab === 'Lịch sử đóng góp' ? <section className="card contribution-list">
          <div className="section-heading"><div><h2>Đóng góp gần đây</h2><p>Mỗi lượt xác nhận được cộng 10 điểm</p></div></div>
          {['Chợ Cồn · Điện thoại cũ', 'Công viên 29/3 · Pin và sạc', 'ĐH Bách khoa · Tai nghe'].map((item, index) => <div className="contribution-row" key={item}><span className="contribution-icon"><Icon name="recycling" /></span><span><b>{item}</b><small>{index + 1} ngày trước</small></span><strong>+10 điểm</strong></div>)}
        </section> : <section className="card personal-info">
          <h2>Thông tin cá nhân</h2>
          <div><span>Họ và tên</span><b>Nguyễn Minh Anh</b></div>
          <div><span>Email</span><b>minhanh@example.com</b></div>
          <div><span>Vai trò</span><b>Thành viên E-Bin</b></div>
        </section>}
      </section>
    </div>
    {selectedReward && <div className="gift-preview-backdrop" onClick={() => setSelectedReward(null)}>
      <div
        className="gift-preview"
        role="dialog"
        aria-modal="true"
        aria-label={`Ảnh phần quà: ${selectedReward.name}`}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="gift-preview-close" aria-label="Đóng ảnh" onClick={() => setSelectedReward(null)}>
          <Icon name="close" />
        </button>
        <img src={selectedReward.image} alt={selectedReward.imageAlt} />
      </div>
    </div>}
  </>;
}

function UserHomePage({ bins, onNavigate }) {
  const featuredBins = bins.slice(0, 3);

  return (
    <div className="user-home">
      <section className="user-home-hero card">
        <div className="user-home-copy">
          <span className="eyebrow">SMART E-BIN · ĐÀ NẴNG</span>
          <h1>Đồ điện tử cũ,<br /><em>gửi đúng nơi.</em></h1>
          <p>Smart E-Bin giúp bạn tìm thùng thu gom thiết bị điện tử gần mình, kiểm tra tình trạng điểm thu gom và gửi đồ cũ đến nơi xử lý phù hợp.</p>
          <div className="user-home-actions">
            <Button variant="primary" onClick={() => onNavigate('find')}><Icon name="travel_explore" />Tìm thùng gần bạn</Button>
            <button className="home-text-button" onClick={() => onNavigate('about')}>Xem hướng dẫn <Icon name="arrow_forward" /></button>
          </div>
          <div className="user-home-promise"><Icon name="verified_user" />Thu gom riêng · Hạn chế ô nhiễm · Góp phần thu hồi tài nguyên</div>
        </div>
        <div className="user-home-art">
          <img src={eWasteHome} alt="Minh hoạ điện thoại và thiết bị điện tử cũ được đưa vào thùng thu gom tái chế" />
          <span className="home-art-badge"><Icon name="recycling" />Tái chế đúng cách</span>
        </div>
      </section>

      <section className="home-impact-section" aria-labelledby="home-impact-title">
        <div className="home-section-heading">
          <div>
            <span className="eyebrow">VÌ SAO CẦN THU GOM RIÊNG?</span>
            <h2 id="home-impact-title">Một điểm đến đúng cách tạo nên khác biệt.</h2>
          </div>
          <p>Thiết bị cũ không nên bị bỏ lẫn với rác sinh hoạt hay tự ý tháo dỡ, đốt bỏ.</p>
        </div>
        <div className="home-impact-grid">
          <article className="card home-impact-card">
            <span className="home-benefit-icon home-benefit-safety"><Icon name="health_and_safety" /></span>
            <h3>Hạn chế chất độc hại phát tán</h3>
            <p>Một số thiết bị có thể chứa chì, thủy ngân hoặc cadmi. Thu gom riêng giúp giảm nguy cơ phát tán khi xử lý sai cách.</p>
          </article>
          <article className="card home-impact-card">
            <span className="home-benefit-icon home-benefit-resources"><Icon name="diamond" /></span>
            <h3>Giữ lại tài nguyên có giá trị</h3>
            <p>Đồng, nhôm, vàng, bạc và các vật liệu khác có thể được thu hồi khi thiết bị đến đúng quy trình xử lý.</p>
          </article>
          <article className="card home-impact-card">
            <span className="home-benefit-icon home-benefit-access"><Icon name="location_on" /></span>
            <h3>Dễ tìm nơi tiếp nhận hơn</h3>
            <p>Bản đồ và trạng thái thùng giúp bạn chủ động chọn điểm thu gom, thay vì để thiết bị cũ lâu ngày trong nhà.</p>
          </article>
        </div>
      </section>

      <section className="home-stat-section" aria-labelledby="home-stat-title">
        <div className="home-stat-heading">
          <span className="eyebrow">BỨC TRANH RÁC THẢI ĐIỆN TỬ</span>
          <h2 id="home-stat-title">Khoảng cách thu gom vẫn còn lớn.</h2>
        </div>
        <div className="home-stat-grid">
          <article className="home-stat-card">
            <strong>62 <small>triệu tấn</small></strong>
            <span>Rác thải điện tử phát sinh trên toàn cầu trong năm 2022.</span>
          </article>
          <article className="home-stat-card">
            <strong>22,3<small>%</small></strong>
            <span>Được ghi nhận là thu gom và tái chế chính thức trên toàn cầu.</span>
          </article>
          <article className="home-stat-card">
            <strong>516.000 <small>tấn</small></strong>
            <span>Lượng phát sinh tại Việt Nam năm 2022 theo ước tính của báo cáo.</span>
          </article>
        </div>
        <p className="home-stat-source">
          Nguồn: <a href="https://ewastemonitor.info/the-global-e-waste-monitor-2024/" target="_blank" rel="noreferrer">The Global E-waste Monitor 2024 (UNITAR &amp; ITU)</a>.
          Số liệu Việt Nam là ước tính, không phải kết quả đo trực tiếp của nhóm; các nguồn có thể khác nhau theo năm và phương pháp thống kê.
        </p>
      </section>

      <section className="home-steps-section" aria-labelledby="home-steps-title">
        <div className="home-section-heading">
          <div>
            <span className="eyebrow">BẮT ĐẦU THẬT ĐƠN GIẢN</span>
            <h2 id="home-steps-title">Ba bước để gửi đồ cũ đúng nơi.</h2>
          </div>
          <Button onClick={() => onNavigate('find')}>Mở bản đồ thu gom <Icon name="arrow_forward" /></Button>
        </div>
        <div className="home-steps-grid">
          <article className="home-step-card"><span>01</span><Icon name="travel_explore" /><h3>Tìm điểm gần bạn</h3><p>Mở bản đồ để xem vị trí các thùng thu gom E-Bin.</p></article>
          <article className="home-step-card"><span>02</span><Icon name="fact_check" /><h3>Kiểm tra tình trạng</h3><p>Xem trạng thái điểm và hướng dẫn tiếp nhận trước khi ghé.</p></article>
          <article className="home-step-card"><span>03</span><Icon name="recycling" /><h3>Gửi riêng thiết bị cũ</h3><p>Không đốt, tháo dỡ hoặc bỏ lẫn thiết bị điện tử vào rác sinh hoạt.</p></article>
        </div>
      </section>

      <section className="home-points-section" aria-labelledby="home-points-title">
        <div className="home-section-heading">
          <div>
            <span className="eyebrow">KẾT NỐI VỚI ĐIỂM THU GOM</span>
            <h2 id="home-points-title">Bắt đầu từ những địa điểm quanh bạn.</h2>
          </div>
          <button className="home-text-button" onClick={() => onNavigate('find')}>Xem tất cả điểm <Icon name="arrow_forward" /></button>
        </div>
        <div className="home-points-grid">
          {featuredBins.map((bin) => <article className="card home-point-card" key={bin.id}>
            <img src={bin.image} alt={`Khu vực gần điểm thu gom ${bin.name}`} />
            <div className="home-point-info">
              <Status tone={bin.status === 'Offline' ? 'gray' : bin.status === 'Đầy' ? 'amber' : 'green'}>{bin.status}</Status>
              <h3>{bin.name}</h3>
              <p><Icon name="location_on" />{bin.address}</p>
              <button onClick={() => onNavigate('find')}>Xem trên bản đồ <Icon name="arrow_forward" /></button>
            </div>
          </article>)}
        </div>
      </section>
    </div>
  );
}

function AboutPage() {
  return <><PageIntro eyebrow="KIẾN THỨC XANH" title="Cho thiết bị cũ một vòng đời mới." description="Rác thải điện tử cần được thu gom đúng cách để bảo vệ sức khỏe và môi trường." /><div className="education-hero card"><div><span className="eyebrow">E-WASTE 101</span><h2>Đừng để thiết bị cũ<br />trở thành gánh nặng.</h2><p>Điện thoại, pin, cáp sạc và thiết bị điện tử chứa vật liệu có thể tái chế — nhưng cần được xử lý an toàn.</p><Button variant="primary">Tìm điểm thu gom <Icon name="arrow_forward" /></Button></div><span className="education-art"><Icon name="eco" /></span></div><div className="education-grid"><article className="card education-card"><span className="education-number">01</span><Icon name="battery_alert" /><h3>Phân loại riêng</h3><p>Không bỏ pin, điện thoại hay thiết bị điện tử chung với rác sinh hoạt.</p></article><article className="card education-card"><span className="education-number">02</span><Icon name="location_on" /><h3>Tìm điểm gần bạn</h3><p>Chọn một điểm E-Bin đang tiếp nhận và kiểm tra giờ hoạt động trước khi đến.</p></article><article className="card education-card"><span className="education-number">03</span><Icon name="volunteer_activism" /><h3>Góp một hành động xanh</h3><p>Mỗi lượt đóng góp đều giúp thiết bị được đưa đến đúng nơi xử lý.</p></article></div><section className="card info-banner"><Icon name="lightbulb" /><div><b>Mẹo nhỏ trước khi mang thiết bị đi</b><p>Sao lưu và xóa dữ liệu cá nhân trên điện thoại, máy tính bảng trước khi gửi tái chế.</p></div></section></>;
}

export default App;
