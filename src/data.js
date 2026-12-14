import choCon from '../assets/cho-con-market.png';
import park from '../assets/29-march-park.png';
import dragonBridge from '../assets/dragon-bridge.png';
import vincom from '../assets/vincom-plaza.png';
import airport from '../assets/da-nang-airport.png';
import school from '../assets/phan-chau-trinh-school.png';
import recycledPen from '../assets/rewards/but_bi_tai_che.jpg';
import canvasBag from '../assets/rewards/tui_vai_canvas.jpg';
import miniPlant from '../assets/rewards/cay_xanh_mini.jpg';
import milkTeaVoucher from '../assets/rewards/tra_sua_30k.jpg';

export const roles = {
  admin: { label: 'Quản trị viên', shortLabel: 'Quản trị', icon: 'admin_panel_settings' },
  collector: { label: 'Đơn vị thu gom', shortLabel: 'Thu gom', icon: 'local_shipping' },
  user: { label: 'Người dùng', shortLabel: 'Người dùng', icon: 'person' },
};

export const demoAccounts = [
  { role: 'admin', email: 'admin@ebin.vn', password: '123456', name: 'Quản trị viên' },
  { role: 'collector', email: 'thugom@ebin.vn', password: '123456', name: 'Đơn vị Môi trường ĐN' },
  { role: 'user', email: 'hocsinh@ebin.vn', password: '123456', name: 'Nguyễn Minh Anh' },
];

export const initialBins = [
  {
    id: 'ebin-01',
    name: 'ĐH Bách khoa Đà Nẵng',
    address: '54 Nguyễn Lương Bằng, Liên Chiểu, Đà Nẵng',
    lat: 16.0738,
    lng: 108.1499,
    fill: 72,
    status: 'Gần đầy',
    x: 16,
    y: 29,
    image: park,
    events: 13,
  },
  {
    id: 'ebin-02',
    name: 'Chợ Cồn',
    address: '90 Hùng Vương, Hải Châu, Đà Nẵng',
    lat: 16.0678,
    lng: 108.2142,
    fill: 55,
    status: 'Bình thường',
    x: 48,
    y: 53,
    image: choCon,
    events: 16,
  },
  {
    id: 'ebin-03',
    name: 'Công viên 29/3',
    address: 'Trung tâm quận Thanh Khê, Đà Nẵng',
    lat: 16.072,
    lng: 108.179,
    fill: 86,
    status: 'Đầy',
    x: 34,
    y: 37,
    image: park,
    events: 19,
  },
  {
    id: 'ebin-04',
    name: 'Cầu Rồng',
    address: 'Đường Trần Hưng Đạo, Sơn Trà, Đà Nẵng',
    lat: 16.0612,
    lng: 108.2278,
    fill: 38,
    status: 'Bình thường',
    x: 70,
    y: 57,
    image: dragonBridge,
    events: 22,
  },
  {
    id: 'ebin-05',
    name: 'Vincom Plaza',
    address: '910A Ngô Quyền, Sơn Trà, Đà Nẵng',
    lat: 16.0716,
    lng: 108.2299,
    fill: 92,
    status: 'Đầy',
    x: 76,
    y: 29,
    image: vincom,
    events: 25,
  },
  {
    id: 'ebin-06',
    name: 'Sân bay Đà Nẵng',
    address: 'Hải Châu, Đà Nẵng',
    lat: 16.0439,
    lng: 108.199,
    fill: 40,
    status: 'Offline',
    x: 43,
    y: 78,
    image: airport,
    events: 28,
  },
  {
    id: 'ebin-07',
    name: 'THPT Phan Châu Trinh',
    address: '154 Lê Lợi, Hải Châu, Đà Nẵng',
    lat: 16.0627,
    lng: 108.213,
    fill: 66,
    status: 'Gần đầy',
    x: 57,
    y: 43,
    image: school,
    events: 31,
  },
];

export const initialAlerts = [
  { id: 1, binId: 'ebin-05', type: 'Thùng đầy', message: 'Mức đầy đạt 92%, cần ưu tiên thu gom.', level: 'Khẩn cấp', time: '2 phút trước', done: false },
  { id: 2, binId: 'ebin-03', type: 'Thùng gần đầy', message: 'Mức đầy đạt 86%, sắp chạm ngưỡng cảnh báo.', level: 'Cảnh báo', time: '12 phút trước', done: false },
  { id: 3, binId: 'ebin-06', type: 'Mất kết nối', message: 'Không nhận được dữ liệu từ thiết bị.', level: 'Cảnh báo', time: '25 phút trước', done: false },
  { id: 4, binId: 'ebin-01', type: 'Thùng gần đầy', message: 'Mức đầy đạt 72%.', level: 'Thông tin', time: '1 giờ trước', done: true },
];

export const collectors = [
  { name: 'Đơn vị Môi trường Đà Nẵng', area: 'Hải Châu, Thanh Khê', status: 'Đang hoạt động', bins: 12 },
  { name: 'Green City Services', area: 'Sơn Trà, Ngũ Hành Sơn', status: 'Đang hoạt động', bins: 8 },
  { name: 'Môi trường Liên Chiểu', area: 'Liên Chiểu, Cẩm Lệ', status: 'Tạm ngưng', bins: 5 },
];

export const members = [
  { name: 'Nguyễn Minh Anh', email: 'minhanh@example.com', contributions: 18, points: 180, lastSeen: 'Hôm nay' },
  { name: 'Trần Quốc Bảo', email: 'quocbao@example.com', contributions: 12, points: 120, lastSeen: 'Hôm qua' },
  { name: 'Lê Thu Hà', email: 'thuha@example.com', contributions: 9, points: 90, lastSeen: '3 ngày trước' },
  { name: 'Phạm Gia Huy', email: 'giahuy@example.com', contributions: 6, points: 60, lastSeen: 'Tuần này' },
  { name: 'Võ Hoàng Nam', email: 'hoangnam@example.com', contributions: 42, points: 420, lastSeen: 'Hôm nay' },
  { name: 'Đặng Ngọc Linh', email: 'ngoclinh@example.com', contributions: 35, points: 350, lastSeen: 'Hôm nay' },
  { name: 'Bùi Khánh Vy', email: 'khanhvy@example.com', contributions: 29, points: 290, lastSeen: 'Hôm qua' },
  { name: 'Phan Đức Long', email: 'duclong@example.com', contributions: 24, points: 240, lastSeen: 'Hôm qua' },
  { name: 'Đỗ Hải Yến', email: 'haiyen@example.com', contributions: 15, points: 150, lastSeen: 'Tuần này' },
];

export const rewards = [
  { name: 'Bút bi tái chế', points: 50, icon: 'edit', image: recycledPen, imageAlt: 'Bút bi làm từ vật liệu tái chế' },
  { name: 'Túi vải canvas', points: 120, icon: 'shopping_bag', image: canvasBag, imageAlt: 'Túi vải canvas màu be' },
  { name: 'Cây xanh mini', points: 200, icon: 'psychiatry', image: miniPlant, imageAlt: 'Chậu cây xanh mini' },
  { name: 'Voucher trà sữa 30k', points: 300, icon: 'local_cafe', image: milkTeaVoucher, imageAlt: 'Ly trà sữa cùng voucher 30 nghìn đồng' },
];
