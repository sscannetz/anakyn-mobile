// ══════════════════════════════════════════════════════
// ProductForm.jsx — ฟอร์มข้อมูลสินค้า (ใช้ร่วมกัน 2 ที่)
//   mode="create" → หน้า "เพิ่มสต๊อกสินค้า" (StockScreen)
//   mode="edit"   → โมดัลแก้ไขในหน้า "สต๊อกสินค้า" (InventoryScreen)
// ฟิลด์เหมือนกันทุกช่อง รวมถึงคำนวณต้นทุนโลหะ/เพชรใหม่ทุกครั้งที่แก้
// ══════════════════════════════════════════════════════
import { useState, useEffect, useRef, createElement } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Image, Platform, Linking,
} from 'react-native';
import ShellModal from './ShellModal';
import SelectInput from './SelectInput';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useScaledStyles } from '../responsive';
import { skuPrefixForMetal } from '../scan';

const GOLD_BAHT_GRAMS = 15.244;
const GOLD_OPTIONS = [
  { key: '9K',  factor: 0.50 },
  { key: '14K', factor: 0.75 },
  { key: '18K', factor: 0.90 },
];
export const METAL_TABS = [
  { key: '9K',     label: '9K',     col: '#550a19', bg: '#fdf0f2', border: '#e8c0c8' },
  { key: '14K',    label: '14K',    col: '#550a19', bg: '#fdf0f2', border: '#e8c0c8' },
  { key: '18K',    label: '18K',    col: '#550a19', bg: '#fdf0f2', border: '#e8c0c8' },
  { key: 'silver', label: 'Silver', col: '#550a19', bg: '#fdf0f2', border: '#e8c0c8' },
  { key: 'platinum', label: 'Platinum', col: '#550a19', bg: '#fdf0f2', border: '#e8c0c8' },
];
// ใช้ร่วมกับหน้าใบสั่งทำด้วย — แหล่งเดียวจะได้ไม่มีทางหลุดกัน
export const SHAPES = [
  'Round Brilliant','Princess Cut','Cushion Cut','Emerald Cut','Asscher Cut',
  'Radiant Cut','Oval Cut','Pear Cut','Marquise Cut','Heart Cut',
  'Elongated Cushion Cut','Baguette Cut','Old Mine Cut','Old European Cut','Rose Cut',
  'Trillion Cut','Kite Cut','Shield Cut','Hexagon Cut',
];
export const COLORS  = ['D','E','F','G','H','I','J','K','L','M','Fancy Yellow','Fancy Pink','Fancy Blue','Fancy Green'];
export const CLARITY = ['FL','IF','VVS1','VVS2','VS1','VS2','SI1','SI2','I1','I2','I3'];

// รหัสหมวดหมู่ที่เก็บใน database — ลำดับตรงกับ T[lang].categories
export const CAT_CODES = ['ring','necklace','earring','bracelet','pendant','other'];

export const T = {
  th: {
    skuSection: 'รหัสสินค้า (SKU)', skuEditLabel: 'รหัสสินค้า',
    photoSection: 'รูปสินค้า', photoHint: 'ถ่ายรูป / อัพโหลด',
    photoTakeNew: 'ถ่ายรูปใหม่', photoGallery: 'เลือกจากคลัง',
    photoMax: 'สูงสุด 4 รูป', photoMain: 'รูปหลัก',
    photoMainHint: 'กดดาวเพื่อเลือกรูปที่จะโชว์ในหน้าสต๊อก',
    photoAdd: 'เพิ่มรูป', photoLoading: 'กำลังโหลดรูป...',
    photoGalleryMulti: 'เลือกจากคลัง (เลือกได้หลายรูป)', photoWorking: 'กำลังย่อรูป...',
    videoSection: 'วิดีโอสินค้า', videoNote: 'สูงสุด 2 คลิป · คลิปละไม่เกิน 100 MB · ไฟล์ .mp4 .mov .webm',
    videoUploading: (n) => `กำลังอัปโหลด ${n}%`, videoOpen: 'กดเพื่อเปิดดู',
    videoTooBig: 'ไฟล์ใหญ่เกิน 100 MB — ตัดคลิปให้สั้นลงแล้วลองใหม่',
    videoBadType: 'รองรับเฉพาะไฟล์วิดีโอ .mp4 .mov .webm',
    videoFail: 'อัปโหลดวิดีโอไม่สำเร็จ ลองใหม่อีกครั้ง',
    videoWait: 'รออัปโหลดวิดีโอให้เสร็จก่อน แล้วค่อยกดบันทึก',
    infoSection: 'ข้อมูลทั่วไป',
    itemName: 'ชื่อสินค้า', itemNamePh: 'เช่น แหวนเพชร Solitaire',
    category: 'หมวดหมู่', stockQty: 'จำนวนในสต๊อก', laborCost: 'ค่าแรงช่าง (บาท)',
    metalSection: 'วัสดุโลหะ',
    goldPriceLabel: 'ราคาทองคำ / บาทละ (96.5%)', silverPriceLabel: 'ราคาเงิน 925 / กรัม',
    platinumPriceLabel: 'ราคาแพลตินัม / กรัม', needPlatPrice: 'กรุณากรอกราคาแพลตินัมต่อกรัม',
    actualWeight: 'น้ำหนักจริง (g)', adjWeight: 'น้ำหนัก +10% (g)',
    diamondSection: 'ข้อมูลเพชร',
    dWeight: 'น้ำหนัก (ct)', dQty: 'จำนวน (เม็ด)',
    dShape: 'ทรงเพชร', dColor: 'สีเพชร', dClarity: 'ความสะอาด',
    dCost: 'ราคาต้นทุนเพชร (บาท)',
    hasCert: 'มีใบเซอร์', noCert: 'ไม่มีใบเซอร์',
    certLab: 'ออกโดย', reportNo: 'Report No.',
    addDiamond: 'เพิ่มเพชรเม็ดถัดไป',
    summarySection: 'สรุปราคา',
    totalCost: 'ราคาทุนรวม', sellingPrice: 'ราคาขาย (กรอกเอง)', profit: 'กำไร',
    showInCatalog: 'Show in catalog',
    saveBtn: (sku) => `บันทึก ${sku} ลงสต๊อก`,
    updateBtn: 'บันทึกการแก้ไข',
    saving: 'กำลังบันทึก...',
    saveSuccess: 'บันทึกสินค้าเรียบร้อย ✓',
    updateSuccess: 'บันทึกการแก้ไขเรียบร้อย ✓',
    needName: 'กรุณากรอกชื่อสินค้าและราคาขาย',
    needSku: 'กรุณากรอกรหัสสินค้า (SKU)',
    categories: ['แหวน','สร้อยคอ','ต่างหู','กำไล','จี้','อื่นๆ'],
    selectPh: 'เลือก...',
    search: 'ค้นหา...',
    tagSection: 'ตัวอย่างป้ายสินค้า',
    tagSize: '50 × 15 มม.',
    tagNote: 'บรรทัด "มีใบเซอร์" ขึ้นเองเมื่อสินค้ามีใบรับรอง',
    tagNamePh: 'ชื่อสินค้า',
    clearForm: 'ล้างฟอร์ม',
    tagAskTitle: 'บันทึกสินค้าแล้ว',
    tagAskSub: 'ปริ้นป้าย tag ของชิ้นนี้เลยไหม',
    tagCopies: 'จำนวนดวง',
    tagPrintBtn: 'ปริ้น tag',
    tagCloseBtn: 'ปิด',
  },
  en: {
    skuSection: 'Product Code (SKU)', skuEditLabel: 'Product Code',
    photoSection: 'Product Photo', photoHint: 'Take photo / Upload',
    photoTakeNew: 'Take new photo', photoGallery: 'Choose from gallery',
    photoMax: 'Up to 4 photos', photoMain: 'Main',
    photoMainHint: 'Tap the star to pick the photo shown in stock list',
    photoAdd: 'Add photo', photoLoading: 'Loading photos...',
    photoGalleryMulti: 'Choose from gallery (multiple)', photoWorking: 'Resizing...',
    videoSection: 'Product Video', videoNote: 'Up to 2 clips · max 100 MB each · .mp4 .mov .webm',
    videoUploading: (n) => `Uploading ${n}%`, videoOpen: 'Tap to open',
    videoTooBig: 'File is larger than 100 MB — trim the clip and try again',
    videoBadType: 'Only .mp4 .mov .webm videos are supported',
    videoFail: 'Video upload failed, please try again',
    videoWait: 'Wait for the video upload to finish before saving',
    infoSection: 'General Info',
    itemName: 'Product Name', itemNamePh: 'e.g. Solitaire Diamond Ring',
    category: 'Category', stockQty: 'Stock Qty', laborCost: 'Labor Cost (THB)',
    metalSection: 'Metal',
    goldPriceLabel: 'Gold price per baht (96.5%)', silverPriceLabel: 'Silver 925 price per gram',
    platinumPriceLabel: 'Platinum price per gram', needPlatPrice: 'Please enter the platinum price per gram',
    actualWeight: 'Actual Weight (g)', adjWeight: 'Weight +10% (g)',
    diamondSection: 'Diamond Info',
    dWeight: 'Weight (ct)', dQty: 'Qty (pcs)',
    dShape: 'Shape', dColor: 'Color', dClarity: 'Clarity',
    dCost: 'Diamond Cost (THB)',
    hasCert: 'Has Certificate', noCert: 'No Certificate',
    certLab: 'Issued by', reportNo: 'Report No.',
    addDiamond: 'Add Next Diamond',
    summarySection: 'Price Summary',
    totalCost: 'Total Cost', sellingPrice: 'Selling Price (manual)', profit: 'Profit',
    showInCatalog: 'Show in catalog',
    saveBtn: (sku) => `Save ${sku} to Stock`,
    updateBtn: 'Save changes',
    saving: 'Saving...',
    saveSuccess: 'Saved successfully ✓',
    updateSuccess: 'Changes saved ✓',
    needName: 'Please fill name and selling price',
    needSku: 'Please fill the product code (SKU)',
    categories: ['Ring','Necklace','Earring','Bracelet','Pendant','Other'],
    selectPh: 'Select...',
    tagSection: 'Tag preview',
    tagSize: '50 × 15 mm',
    tagNote: 'The "certificate" line appears by itself when the item has one',
    tagNamePh: 'Product name',
    clearForm: 'Clear form',
    tagAskTitle: 'Product saved',
    tagAskSub: 'Print the tag for this item now?',
    tagCopies: 'Copies',
    tagPrintBtn: 'Print tag',
    tagCloseBtn: 'Close',
    search: 'Search...',
  },
};

import TagPreview from './TagPreview';
import { printTags } from '../print';
import { api, uploadVideoFile } from '../api';

const fmt = (n) => {
  const num = Number(n);
  return Math.round(Number.isFinite(num) ? num : 0).toLocaleString('th-TH');
};
const newDiamond = () => ({
  id: Date.now() + Math.random(), weight: '', qty: '1', shape: '', color: '',
  clarity: '', hasCert: false, certLab: 'GIA', certNo: '', cost: '',
});

// แปลงเพชรจาก database (JSONB array หรือ string) → state ของฟอร์ม
function parseDiamonds(raw) {
  let list = raw;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch (_) { list = []; } }
  if (!Array.isArray(list) || list.length === 0) return [newDiamond()];
  return list.map((d, i) => ({
    id: Date.now() + i + Math.random(),
    weight:  d?.weight  != null ? String(d.weight)  : '',
    qty:     d?.qty     != null ? String(d.qty)     : '1',
    shape:   d?.shape   || '',
    color:   d?.color   || '',
    clarity: d?.clarity || '',
    hasCert: !!d?.hasCert,
    certLab: d?.certLab || 'GIA',
    certNo:  d?.certNo  || '',
    cost:    d?.cost    != null ? String(d.cost)    : '',
  }));
}

const str = (v) => (v == null ? '' : String(v));

// ── วิดีโอสินค้า ──────────────────────────────────────────────
// ไฟล์วิดีโอเก็บในที่เก็บไฟล์ (Supabase Storage) ฐานข้อมูลจดแค่ลิงก์ — ต่างจากรูปที่เก็บเป็น base64
const VIDEO_MAX = 2;
const VIDEO_MAX_BYTES = 100 * 1024 * 1024;
const VIDEO_TYPES = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
// ชนิดไฟล์ที่ส่งให้ backend — เชื่อ mimeType ก่อน ไม่มีค่อยดูนามสกุล (บางเครื่องไม่บอกชนิดมา)
function videoMime(a) {
  const m = String(a?.mimeType || a?.file?.type || '').toLowerCase();
  if (Object.values(VIDEO_TYPES).includes(m)) return m;
  const ext = String(a?.fileName || a?.uri || '').split('?')[0].split('.').pop().toLowerCase();
  return VIDEO_TYPES[ext] || null;
}
// ลิงก์จาก database → state ของฟอร์ม (pct = null คืออัปเสร็จแล้ว)
const toVideoState = (list) => (Array.isArray(list) ? list : [])
  .filter(u => typeof u === 'string' && u).slice(0, VIDEO_MAX)
  .map(u => ({ key: u, url: u, preview: u, name: '', pct: null }));

function Field({ label, children }) {
  const { styles: s, t: th } = useScaledStyles(baseStyles);
  return <View style={s.field}><Text style={s.fieldLabel}>{label}</Text>{children}</View>;
}
function Sec({ children }) {
  const { styles: s, t: th } = useScaledStyles(baseStyles);
  return <View style={s.sec}>{children}</View>;
}
function SecHead({ icon, children, col = th.brand }) {
  const { styles: s, sc, t: th } = useScaledStyles(baseStyles);
  return (
    <View style={s.secHead}>
      <MaterialCommunityIcons name={icon} size={sc(14)} color={col} />
      <Text style={[s.secHeadText, { color: col }]}>{children}</Text>
    </View>
  );
}
// ช่องติ๊กสี่เหลี่ยม — คนละตัวกับ Toggle (สวิตช์) ที่ใช้กับใบเซอร์
function CheckBox({ on, onChange, label }) {
  const { styles: s, sc, t: th } = useScaledStyles(baseStyles);
  return (
    <TouchableOpacity
      dataSet={{ hov: 'btn' }}
      onPress={() => onChange(!on)}
      style={s.cbRow}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!on }}
    >
      <View style={[s.cbBox, { backgroundColor: on ? th.brandBg : 'transparent', borderColor: on ? th.brandBg : th.line2 }]}>
        {on ? <MaterialCommunityIcons name="check" size={sc(11)} color={th.brandOn} /> : null}
      </View>
      <Text style={[s.cbLabel, { color: on ? th.brand : th.muted2 }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Toggle({ on, onChange }) {
  const { styles: s, t: th } = useScaledStyles(baseStyles);
  return (
    <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => onChange(!on)} style={[s.toggle, { backgroundColor: on ? th.brandBg : th.line2 }]}>
      <View style={[s.toggleKnob, { left: on ? 18 : 2 }]} />
    </TouchableOpacity>
  );
}

/**
 * mode        'create' | 'edit'
 * lang        'th' | 'en'
 * product     สินค้าที่จะแก้ (เฉพาะ mode="edit")
 * nextSkuNum  เลข SKU ถัดไป (เฉพาะ mode="create") — ใช้เมื่อไม่มี nextSkuNums
 * nextSkuNums เลขถัดไปแยกตามคำนำหน้า { ANAKYN, SVAKYN, PLAKYN } (คำนำหน้าเปลี่ยนตามแท็บวัสดุโลหะ)
 * stockCount  จำนวนสินค้าในสต๊อก ใช้กับปุ่ม Reset ของ SKU
 * onSubmit    async (payload) => saved — โยน error ออกมาได้เลย ฟอร์มจะโชว์ให้
 */
export default function ProductForm({
  mode = 'create', lang = 'th', product = null,
  nextSkuNum = 1, nextSkuNums = null, stockCount = 0, onSubmit, wide = false,
}) {
  const { styles: s, sc, t: th } = useScaledStyles(baseStyles);
  const t = T[lang];
  const isEdit = mode === 'edit';

  // เลข SKU แยกตามคำนำหน้า — ทอง ANAKYN# · เงิน SVAKYN# · แพลตตินัม PLAKYN# (นับแยกกัน)
  const buildSkuNums = () => ({
    ANAKYN: nextSkuNums?.ANAKYN ?? nextSkuNum,
    SVAKYN: nextSkuNums?.SVAKYN ?? 1,
    PLAKYN: nextSkuNums?.PLAKYN ?? 1,
  });
  const [skuNums, setSkuNums] = useState(buildSkuNums);
  const [skuBase, setSkuBase] = useState(buildSkuNums);   // ค่าที่ปุ่ม Reset จะย้อนกลับไป
  // เลขที่พิมพ์ค้างอยู่ในช่อง — null = ไม่ได้แก้ ให้โชว์ skuNum ที่รันเอง
  const [skuEdit, setSkuEdit] = useState(null);
  const [sku, setSku]       = useState('');
  // รูปสินค้าสูงสุด 4 รูป — เก็บเป็นอาเรย์ของ uri (หรือ data: base64 ที่โหลดจาก database)
  // mainIdx = ช่องที่ติดดาว ตอนบันทึกจะย้ายรูปนั้นไปเป็นตัวแรกของอาเรย์
  // ★ backend ยึด photos[0] เป็นรูปหลักแล้ว sync ลง photo_url เสมอ
  const [photos, setPhotos]         = useState([]);
  const [photosOrig, setPhotosOrig] = useState([]);   // ของเดิมจาก database — ใช้เช็คว่าแตะรูปหรือยัง
  const [mainIdx, setMainIdx]       = useState(0);
  const [photoBusy, setPhotoBusy]   = useState('');   // '' | 'load' (ดึงรูปเดิม) | 'resize' (ย่อรูปใหม่)
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const PHOTO_MAX  = 4;
  // กันคำตอบเก่ามาทับ: สลับสินค้าเร็ว ๆ แล้วคำตอบของชิ้นก่อนมาทีหลัง จะเขียนทับรูปชิ้นใหม่
  const photoReq = useRef(0);
  // วิดีโอสูงสุด 2 คลิป — เลือกไฟล์แล้วอัปโหลดทันที ได้ลิงก์มาเก็บไว้ รอกดบันทึกสินค้า
  // แต่ละตัว: { key, url (ลิงก์หลังอัปเสร็จ), preview, name, pct (0-99 กำลังอัป · null เสร็จแล้ว) }
  const [videos, setVideos]         = useState([]);
  const [videosOrig, setVideosOrig] = useState([]);   // ลิงก์เดิมจาก database — ใช้เช็คว่าแตะวิดีโอหรือยัง
  const [videoErr, setVideoErr]     = useState('');

  const [goldPrice, setGoldPrice]     = useState('67300');
  const [silverPrice, setSilverPrice] = useState('33.50');
  const [platinumPrice, setPlatinumPrice] = useState('');   // ไม่ตั้งค่าเริ่มต้น ราคาขยับบ่อย
  const [metalKey, setMetalKey]       = useState('18K');
  // คำนำหน้า SKU ตามแท็บโลหะ (หน้าแก้ไขไม่ใช้ — รหัสเดิมคงไว้)
  const skuPrefix = skuPrefixForMetal(metalKey);
  const skuNum = skuNums[skuPrefix];
  const setSkuNum = (v) => setSkuNums(m => ({ ...m, [skuPrefix]: typeof v === 'function' ? v(m[skuPrefix]) : v }));
  const [metalWeight, setMetalWeight] = useState('');
  const [laborCost, setLaborCost]     = useState('');
  const [itemName, setItemName]       = useState('');
  const [catCode, setCatCode]         = useState(CAT_CODES[0]);
  const [qty, setQty]                 = useState('1');
  const [diamonds, setDiamonds]       = useState([newDiamond()]);
  const [sellingPrice, setSellingPrice] = useState('');
  const [showInCatalog, setShowInCatalog] = useState(false);

  const [saving, setSaving]           = useState(false);
  const [saveError, setSaveError]     = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // ป้าย tag ที่เด้งถามหลังบันทึก — เก็บ "ภาพนิ่ง" ของสินค้าที่เพิ่งบันทึก
  // ต้องเก็บก่อน resetForm() ไม่งั้นฟอร์มถูกล้างแล้วจะเหลือแต่ป้ายเปล่า
  const [tagAsk, setTagAsk]       = useState(null);   // null = ไม่เด้ง
  const [tagCopies, setTagCopies] = useState(1);


  // create: เลข SKU วิ่งตามหน้าแม่
  useEffect(() => {
    if (isEdit) return;
    const n = buildSkuNums();
    setSkuNums(n); setSkuBase(n);
  }, [nextSkuNum, nextSkuNums, isEdit]);

  // edit: เติมค่าจากสินค้าที่เลือก ทุกครั้งที่เปลี่ยนตัว
  useEffect(() => {
    if (!isEdit || !product) return;
    setSku(str(product.sku));
    // รายการสินค้าในหน้าสต๊อกส่งมาแค่ photo_url (รูปหลัก) เพื่อไม่ให้โหลดหนัก
    // รูปที่ 2-4 ต้องยิงถามทีละชิ้นตอนเปิดฟอร์ม ไม่งั้นกดบันทึกแล้วรูปที่เหลือจะหายหมด
    const first = product.photo_url ? [product.photo_url] : [];
    setPhotos(first); setPhotosOrig(first); setMainIdx(0);
    // รายการสินค้าส่งลิงก์วิดีโอมาด้วยอยู่แล้ว (ก้อนเล็ก) ใช้ได้เลย
    const vids = toVideoState(product.videos);
    setVideos(vids); setVideosOrig(vids.map(v => v.url)); setVideoErr('');
    if (product.id) {
      const token = ++photoReq.current;
      setPhotoBusy('load');
      api.getProduct(product.id)
        .then(full => {
          if (token !== photoReq.current) return;
          const list = Array.isArray(full?.photos) ? full.photos.filter(Boolean).slice(0, PHOTO_MAX) : [];
          const next = list.length ? list : (full?.photo_url ? [full.photo_url] : []);
          setPhotos(next); setPhotosOrig(next); setMainIdx(0);
          if (full?.platinum_price_at_creation != null) setPlatinumPrice(str(full.platinum_price_at_creation));
          // เผื่อรายการที่ส่งมาไม่มีลิงก์วิดีโอ (backend รุ่นเก่า) — เติมจากตัวเต็ม ถ้ายังไม่ได้แตะอะไร
          if (!Array.isArray(product.videos)) {
            const fv = toVideoState(full?.videos);
            setVideos(cur => (cur.length ? cur : fv)); setVideosOrig(fv.map(v => v.url));
          }
        })
        .catch(() => {})
        .finally(() => { if (token === photoReq.current) setPhotoBusy(''); });
    }
    setItemName(str(product.name));
    setCatCode(CAT_CODES.includes(product.category) ? product.category : 'other');
    setQty(str(product.stock_qty ?? 0));
    setLaborCost(product.labor_cost ? str(product.labor_cost) : '');
    setMetalKey(METAL_TABS.some(m => m.key === product.metal_type) ? product.metal_type : '18K');
    setMetalWeight(product.metal_weight_g ? str(product.metal_weight_g) : '');
    if (product.gold_price_at_creation)   setGoldPrice(str(product.gold_price_at_creation));
    if (product.silver_price_at_creation) setSilverPrice(str(product.silver_price_at_creation));
    setPlatinumPrice(product.platinum_price_at_creation != null ? str(product.platinum_price_at_creation) : '');
    setDiamonds(parseDiamonds(product.diamonds));
    setSellingPrice(product.sale_price != null ? str(product.sale_price) : '');
    setShowInCatalog(product.is_published === true);
    setSaveError(''); setSaveSuccess(false);
  }, [isEdit, product?.id]);

  const isSilver = metalKey === 'silver';
  const isPlat   = metalKey === 'platinum';
  const isGold   = !isSilver && !isPlat;
  const tab      = METAL_TABS.find(m => m.key === metalKey) || METAL_TABS[2];
  const goldOpt  = GOLD_OPTIONS.find(o => o.key === metalKey) || GOLD_OPTIONS[2];

  const wNum       = parseFloat(metalWeight) || 0;
  const wAdj       = wNum * 1.1;
  const gpg        = (parseFloat(goldPrice) || 0) / GOLD_BAHT_GRAMS;
  const goldCost   = isGold   ? Math.round(wAdj * gpg * goldOpt.factor) : 0;
  const silvCost   = isSilver ? Math.round(wAdj * (parseFloat(silverPrice) || 0)) : 0;
  const platCost   = isPlat   ? Math.round(wAdj * (parseFloat(platinumPrice) || 0)) : 0;
  const metalCost  = isGold ? goldCost : isPlat ? platCost : silvCost;
  const dTotalCost = diamonds.reduce((sum, d) => sum + (parseFloat(d.cost) || 0), 0);
  const totalCost  = metalCost + dTotalCost + (parseFloat(laborCost) || 0);
  const skuLabel   = `${skuPrefix}#${String(skuNum).padStart(4, '0')}`;

  const updD = (id, k, v) => setDiamonds(ds => ds.map(d => d.id === id ? { ...d, [k]: v } : d));

  // สินค้าสมมติจากค่าที่กรอกอยู่ตอนนี้ — ส่งให้ตัวอย่างป้ายวาดใหม่ทุกครั้งที่พิมพ์
  const previewProduct = {
    name: itemName.trim() || t.tagNamePh,
    sku: isEdit ? (sku || skuLabel) : skuLabel,
    sale_price: parseFloat(sellingPrice) || 0,
    metal_type: metalKey,
    metal_weight_g: wNum || null,
    diamonds,
    has_certificate: diamonds.some(d => d.hasCert),
  };

  const clearForm = () => {
    setSkuEdit(null);
    setItemName(''); setCatCode(CAT_CODES[0]); setQty('1'); setLaborCost('');
    setMetalWeight(''); setSellingPrice(''); setDiamonds([newDiamond()]);
    setShowInCatalog(false);
    setPhotos([]); setPhotosOrig([]); setMainIdx(0); setSaveError(''); setSaveSuccess(false);
    setVideos([]); setVideosOrig([]); setVideoErr('');
  };

  // เลือกจากคลัง = เลือกทีเดียวได้หลายรูป (เท่าที่เหลือช่อง) · กล้อง = ทีละรูปตามปกติ
  const pickPhoto = async (fromCamera) => {
    setPhotoMenuOpen(false);
    const room = PHOTO_MAX - photos.length;
    if (room <= 0) return;

    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({
          quality: 0.8,
          allowsMultipleSelection: true,
          selectionLimit: room,          // กันเลือกเกินช่องที่เหลือ
        });
    if (result.canceled || !result.assets?.length) return;

    // บางแพลตฟอร์มไม่สน selectionLimit — ตัดซ้ำที่นี่อีกชั้นกันพลาด
    const picked = result.assets.slice(0, room);
    setPhotoBusy('resize');
    try {
      // ย่อ 450px / คุณภาพ 0.7 ≈ 40-60KB ต่อรูป — 4 รูปแล้วยังไม่ทำให้แถวใน database บวมเกินไป
      // ย่อทีละรูปตามลำดับ ไม่ยิงพร้อมกัน เพราะรูปใหญ่ ๆ หลายรูปพร้อมกันทำให้เครื่องช้าหน่วง
      const out = [];
      for (const a of picked) {
        const m = await ImageManipulator.manipulateAsync(
          a.uri, [{ resize: { width: 450 } }],
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );
        out.push(m.uri);
      }
      setPhotos(prev => [...prev, ...out].slice(0, PHOTO_MAX));
    } finally {
      setPhotoBusy('');
    }
  };

  // เลือกวิดีโอ 1 คลิป → ขอลิงก์อัปโหลดจาก backend → ส่งไฟล์ตรงไปที่เก็บไฟล์ พร้อมโชว์ %
  const pickVideo = async () => {
    if (videos.length >= VIDEO_MAX) return;
    setVideoErr('');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    let result;
    try {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'] });
    } catch (_) {
      // เว็บ: เลือกไฟล์ที่ไม่ใช่รูป/วิดีโอ ตัวเลือกไฟล์จะโยน error ออกมา
      setVideoErr(t.videoBadType); return;
    }
    if (result.canceled || !result.assets?.length) return;

    const a = result.assets[0];
    const type = videoMime(a);
    if (!type) { setVideoErr(t.videoBadType); return; }
    if (a.fileSize > VIDEO_MAX_BYTES) { setVideoErr(t.videoTooBig); return; }

    const key = `${Date.now()}-${Math.random()}`;
    const patch = (v) => setVideos(list => list.map(x => (x.key === key ? { ...x, ...v } : x)));
    setVideos(list => [...list, { key, url: null, preview: a.uri, name: a.fileName || '', pct: 0 }].slice(0, VIDEO_MAX));
    try {
      // เว็บได้ File มาตรง ๆ · มือถือได้ที่อยู่ไฟล์ ต้องแปลงเป็น blob ก่อน
      const blob = a.file || await (await fetch(a.uri)).blob();
      if (blob.size > VIDEO_MAX_BYTES) throw new Error(t.videoTooBig);
      const { upload_url, public_url } = await api.videoUploadUrl({ type, size: blob.size });
      await uploadVideoFile(upload_url, blob, type, (pct) => patch({ pct }));
      patch({ url: public_url, pct: null });
    } catch (err) {
      setVideos(list => list.filter(x => x.key !== key));
      setVideoErr(err?.message || t.videoFail);
    }
  };

  const toBase64 = async (uri) => {
    const data = await fetch(uri);
    const blob = await data.blob();
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  };

  const resetForm = () => {
    setItemName(''); setMetalWeight(''); setLaborCost(''); setSellingPrice('');
    setShowInCatalog(false);
    setDiamonds([newDiamond()]); setQty('1');
    setPhotos([]); setPhotosOrig([]); setMainIdx(0);
    setVideos([]); setVideosOrig([]); setVideoErr('');
  };

  const handleSave = async () => {
    if (!itemName.trim() || !sellingPrice) { setSaveError(t.needName); return; }
    if (isEdit && !sku.trim())             { setSaveError(t.needSku);  return; }
    if (isPlat && !(parseFloat(platinumPrice) > 0)) { setSaveError(t.needPlatPrice); return; }
    // วิดีโอที่ยังอัปไม่เสร็จยังไม่มีลิงก์ — บันทึกตอนนี้คลิปนั้นจะหาย
    if (videos.some(v => v.pct != null)) { setSaveError(t.videoWait); return; }

    setSaving(true); setSaveError(''); setSaveSuccess(false);
    try {
      // ── รูป ───────────────────────────────────────────────────────
      // เรียงใหม่ให้รูปที่ติดดาวมาเป็นตัวแรก — backend ยึด photos[0] เป็นรูปหลัก
      const ordered = photos.length
        ? [photos[Math.min(mainIdx, photos.length - 1)],
           ...photos.filter((_, i) => i !== Math.min(mainIdx, photos.length - 1))]
        : [];
      // ส่งเฉพาะตอนที่เปลี่ยนจริง (base64 ก้อนใหญ่ ไม่ต้องส่งซ้ำทุกครั้งที่แก้แค่ข้อความ)
      let photoList;                                    // undefined = ไม่แตะคอลัมน์รูป
      if (ordered.length !== photosOrig.length || ordered.some((u, i) => u !== photosOrig[i])) {
        photoList = [];
        for (const uri of ordered) {
          photoList.push(uri.startsWith('data:') ? uri : await toBase64(uri));
        }
      }

      const dList = diamonds.filter(d => d.weight || d.cost).map(d => ({
        weight: parseFloat(d.weight) || 0, qty: parseInt(d.qty, 10) || 1,
        shape: d.shape, color: d.color, clarity: d.clarity,
        hasCert: d.hasCert, certLab: d.certLab, certNo: d.certNo,
        cost: parseFloat(d.cost) || 0,
      }));

      const payload = {
        sku: isEdit ? sku.trim() : skuLabel,
        name: itemName.trim(),
        category: catCode,
        metal_type: metalKey,
        metal_weight_g: wNum || null,
        metal_weight_adj_g: wNum > 0 ? wAdj : null,
        gold_price_at_creation:   isGold   ? parseFloat(goldPrice)   : null,
        silver_price_at_creation: isSilver ? parseFloat(silverPrice) : null,
        platinum_price_at_creation: isPlat ? parseFloat(platinumPrice) : null,
        metal_cost: metalCost,
        labor_cost: parseFloat(laborCost) || 0,
        // POST: backend stringify ให้เอง — PUT: เขียนลงคอลัมน์ JSONB ตรง ๆ จึงต้อง stringify ที่นี่
        diamonds: isEdit ? JSON.stringify(dList) : dList,
        diamond_total_cost: dTotalCost,
        has_certificate: diamonds.some(d => d.hasCert),
        certificate_no: diamonds[0]?.certNo || null,
        cost_price: totalCost,
        sale_price: parseFloat(sellingPrice) || 0,
        stock_qty: parseInt(qty, 10) || 0,
        is_published: showInCatalog,
      };
      // ส่ง photos อย่างเดียวพอ — backend ตั้ง photo_url = photos[0] ให้เอง
      // (ถ้าส่งทั้งคู่มาเองมีโอกาสหลุดกัน หน้าสต๊อกจะโชว์คนละรูปกับที่ติดดาวไว้)
      if (photoList !== undefined) payload.photos = photoList;
      // วิดีโอ = ลิงก์ล้วน ๆ · หน้าแก้ไขส่งเฉพาะตอนที่เปลี่ยนจริง
      const videoList = videos.map(v => v.url).filter(Boolean);
      const videosChanged = videoList.length !== videosOrig.length || videoList.some((u, i) => u !== videosOrig[i]);
      if (!isEdit || videosChanged) payload.videos = videoList;

      await onSubmit?.(payload);
      setSaveSuccess(true);

      // ★ ต้องสร้างก่อน resetForm() — หลัง reset ค่าในฟอร์มหายหมด
      // ใช้ dList (เพชรที่กรองแล้ว) ไม่ใช่ state diamonds ดิบ ๆ
      // จะได้ตรงกับที่ปริ้นจากหน้า "สต๊อกสินค้า" เป๊ะ
      setTagCopies(1);
      setTagAsk({
        name: payload.name,
        sku: payload.sku,
        sale_price: payload.sale_price,
        metal_type: payload.metal_type,
        metal_weight_g: payload.metal_weight_g,
        diamonds: dList,
        has_certificate: payload.has_certificate,
      });

      if (isEdit) setVideosOrig(videoList);
      if (isEdit && photoList !== undefined) {
        setPhotos(ordered); setPhotosOrig(ordered); setMainIdx(0);
      }
      else if (!isEdit) {
        // (เฉพาะหน้าเพิ่มสต๊อก — หน้าแก้ไขต้องคงค่าที่เพิ่งบันทึกไว้ ไม่ล้างฟอร์ม)
        // Reset จะกลับมาที่ "ถัดจากเลขที่เพิ่งบันทึก" ของชุดนั้น
        setSkuBase(b => ({ ...b, [skuPrefix]: Math.max(b[skuPrefix], skuNum + 1) }));
        setSkuNum(n => n + 1); resetForm();
      }
    } catch (err) {
      setSaveError(err?.message || (lang === 'th' ? 'ไม่สามารถบันทึกสินค้าได้' : 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {!!saveError && <View style={s.errBox}><Text style={s.errText}>{saveError}</Text></View>}
      {saveSuccess && <View style={s.okBox}><Text style={s.okText}>{isEdit ? t.updateSuccess : t.saveSuccess}</Text></View>}

      {/* จอกว้าง = สองคอลัมน์ · ซ้าย ข้อมูลสินค้า · ขวา รูป + ตัวอย่างป้าย + ปุ่มบันทึก */}
      <View style={[s.cols, !wide && s.colsNarrow]}>
      <View style={[s.colMain, !wide && s.colFull]}>

      {/* SKU */}
      <Sec>
        <SecHead icon="barcode">{isEdit ? t.skuEditLabel : t.skuSection}</SecHead>
        {isEdit ? (
          <TextInput dataSet={{ hov: 'field' }} style={s.input} value={sku} onChangeText={setSku}
            autoCapitalize="characters" placeholder="ANAKYN#0001" placeholderTextColor={th.faint} />
        ) : (
          <View style={s.skuRow}>
            <View style={s.skuPrefix}><Text style={s.skuPrefixText}>{skuPrefix}</Text></View>
            <Text style={s.skuHash}>#</Text>
            <TextInput
              dataSet={{ hov: 'field' }}
              style={s.skuNum}
              value={skuEdit ?? String(skuNum).padStart(4, '0')}
              onChangeText={(v) => {
                const clean = v.replace(/[^0-9]/g, '').slice(0, 4);
                setSkuEdit(clean);
                if (clean !== '') setSkuNum(Math.max(1, parseInt(clean, 10) || 1));
              }}
              onBlur={() => setSkuEdit(null)}
              keyboardType="number-pad"
              selectTextOnFocus
              textAlign="center"
              maxLength={4} />
            <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => { setSkuEdit(null); setSkuNum(n => Math.max(1, n - 1)); }} style={s.skuBtn}><Text style={s.skuBtnText}>−1</Text></TouchableOpacity>
            <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => { setSkuEdit(null); setSkuNum(skuBase[skuPrefix]); }} style={s.skuBtn}><Text style={s.skuBtnText}>Reset</Text></TouchableOpacity>
            <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => { setSkuEdit(null); setSkuNum(n => n + 1); }} style={[s.skuBtn, s.skuBtnPlus]}><Text style={[s.skuBtnText, { color: th.brand }]}>+1</Text></TouchableOpacity>
          </View>
        )}
      </Sec>

      {/* INFO */}
      <Sec>
        <SecHead icon="information">{t.infoSection}</SecHead>
        <Field label={t.itemName}>
          <TextInput dataSet={{ hov: 'field' }} style={s.input} value={itemName} onChangeText={setItemName} placeholder={t.itemNamePh} placeholderTextColor={th.faint} />
        </Field>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.fieldLabel}>{t.category}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {CAT_CODES.map((code, i) => (
                  <TouchableOpacity dataSet={{ hov: 'btn' }} key={code} onPress={() => setCatCode(code)}
                    style={[s.catChip, { backgroundColor: catCode === code ? th.brandBg : th.card2, borderColor: catCode === code ? th.brandBg : th.softer }]}>
                    <Text style={[s.catChipText, { color: catCode === code ? th.brandOn : th.muted2 }]}>{t.categories[i]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field label={t.stockQty}>
              <TextInput dataSet={{ hov: 'field' }} style={s.input} value={qty} onChangeText={setQty} keyboardType="numeric" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t.laborCost}>
              <TextInput dataSet={{ hov: 'field' }} style={s.input} value={laborCost} onChangeText={setLaborCost} keyboardType="numeric" placeholder="0" placeholderTextColor={th.faint} />
            </Field>
          </View>
        </View>
      </Sec>

      {/* METAL */}
      <Sec>
        <SecHead icon="layers">{t.metalSection}</SecHead>
        <View style={s.metalTabs}>
          {METAL_TABS.map((tb, i) => {
            const active = metalKey === tb.key;
            return (
              <TouchableOpacity dataSet={{ hov: 'btn' }} key={tb.key} onPress={() => { setMetalKey(tb.key); setMetalWeight(''); }}
                style={[s.metalTab, { backgroundColor: active ? tb.col : th.brandOn, borderRightWidth: i < METAL_TABS.length - 1 ? 0.5 : 0, borderRightColor: th.line2 }]}>
                <Text style={[s.metalTabText, { color: active ? th.brandOn : tb.col }]}>{tb.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={[s.metalBox, { backgroundColor: tab.bg, borderColor: tab.border }]}>
          <Field label={isGold ? t.goldPriceLabel : isPlat ? t.platinumPriceLabel : t.silverPriceLabel}>
            <TextInput dataSet={{ hov: 'field' }} style={[s.input, { borderColor: tab.border }]}
              value={isGold ? goldPrice : isPlat ? platinumPrice : silverPrice}
              onChangeText={isGold ? setGoldPrice : isPlat ? setPlatinumPrice : setSilverPrice}
              keyboardType="numeric" placeholder={isPlat ? '0.00' : undefined} placeholderTextColor={th.faint} />
          </Field>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Field label={t.actualWeight}>
                <TextInput dataSet={{ hov: 'field' }} style={[s.input, { borderColor: tab.border }]} value={metalWeight} onChangeText={setMetalWeight} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={th.faint} />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t.adjWeight}>
                <View style={[s.input, { backgroundColor: th.soft, borderColor: th.line3, justifyContent: 'center' }]}>
                  <Text style={{ fontSize: 13, fontWeight: '500', color: th.brand }}>{wNum > 0 ? wAdj.toFixed(2) : '—'} g</Text>
                </View>
              </Field>
            </View>
          </View>
          <View style={[s.costBox, { backgroundColor: tab.bg, borderColor: tab.border }]}>
            <Text style={[s.costBoxLabel, { color: tab.col }]}>{isGold ? `ต้นทุนทอง ${metalKey}` : isPlat ? 'ต้นทุนแพลตินัม' : 'ต้นทุนเงิน 925'}</Text>
            <Text style={[s.costBoxValue, { color: tab.col }]}>฿{fmt(metalCost)}</Text>
          </View>
        </View>
      </Sec>

      {/* DIAMONDS */}
      <Sec>
        <SecHead icon="diamond-outline" col={th.brand}>{t.diamondSection}</SecHead>
        {diamonds.map((d, idx) => (
          <View key={d.id} style={s.diamondBox}>
            <View style={s.diamondHeader}>
              <Text style={s.diamondTitle}>{lang === 'th' ? `เพชรเม็ดที่ ${idx + 1}` : `Diamond #${idx + 1}`} {idx === 0 ? '(หลัก)' : '(ข้าง)'}</Text>
              {idx > 0 && (
                <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => setDiamonds(ds => ds.filter(x => x.id !== d.id))} style={s.removeBtn}>
                  <MaterialCommunityIcons name="close" size={sc(10)} color={th.brand} />
                </TouchableOpacity>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field label={t.dWeight}>
                  <TextInput dataSet={{ hov: 'field' }} style={[s.input, s.dInput]} value={d.weight} onChangeText={v => updD(d.id, 'weight', v)} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={th.faint} />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label={t.dQty}>
                  <TextInput dataSet={{ hov: 'field' }} style={[s.input, s.dInput]} value={d.qty} onChangeText={v => updD(d.id, 'qty', v)} keyboardType="numeric" />
                </Field>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[['dShape', SHAPES, 'shape'], ['dColor', COLORS, 'color'], ['dClarity', CLARITY, 'clarity']].map(([field, opts, dKey]) => (
                <View key={field} style={{ flex: 1 }}>
                  <Field label={t[field]}>
                    <SelectInput
                      value={d[dKey]}
                      onChange={v => updD(d.id, dKey, v)}
                      options={opts}
                      placeholder={t.selectPh}
                      title={t[field]}
                      style={[s.input, s.dInput]}
                      css={{ backgroundColor: th.soft, border: '0.5px solid #ece0e3', borderRadius: 8, padding: 9, fontSize: 11, lineHeight: '15px' }}
                    />
                  </Field>
                </View>
              ))}
            </View>
            <View style={s.certRow}>
              <Toggle on={d.hasCert} onChange={v => updD(d.id, 'hasCert', v)} />
              <Text style={[s.toggleLabel, { color: d.hasCert ? th.brand : th.muted2 }]}>{d.hasCert ? t.hasCert : t.noCert}</Text>
            </View>
            {d.hasCert && (
              <View style={s.certBox}>
                <View style={s.certLabRow}>
                  {['IGI','GIA'].map((lab, i) => (
                    <TouchableOpacity dataSet={{ hov: 'btn' }} key={lab} onPress={() => updD(d.id, 'certLab', lab)}
                      style={[s.certLabBtn, { backgroundColor: d.certLab === lab ? th.brandBg : th.card, borderRightWidth: i === 0 ? 0.5 : 0, borderRightColor: th.line }]}>
                      <Text style={[s.certLabText, { color: d.certLab === lab ? th.brandOn : th.brand }]}>{lab}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Field label={t.reportNo}>
                  <TextInput dataSet={{ hov: 'field' }} style={[s.input, s.dInput]} value={d.certNo} onChangeText={v => updD(d.id, 'certNo', v)} placeholder="e.g. 2486901234" placeholderTextColor={th.faint} />
                </Field>
              </View>
            )}
            <Field label={t.dCost}>
              <TextInput dataSet={{ hov: 'field' }} style={[s.input, s.dInput]} value={d.cost} onChangeText={v => updD(d.id, 'cost', v)} keyboardType="numeric" placeholder="0" placeholderTextColor={th.faint} />
            </Field>
          </View>
        ))}
        <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => setDiamonds(ds => [...ds, newDiamond()])} style={s.addDiamondBtn}>
          <MaterialCommunityIcons name="plus" size={sc(14)} color={th.brand} />
          <Text style={s.addDiamondText}>{t.addDiamond}</Text>
        </TouchableOpacity>
      </Sec>

      {/* SUMMARY */}
      <Sec>
        <SecHead icon="currency-usd">{t.summarySection}</SecHead>
        {[
          [lang === 'th' ? `ต้นทุนโลหะ (${metalKey})` : `Metal Cost (${metalKey})`, metalCost],
          [lang === 'th' ? 'ต้นทุนเพชรรวม' : 'Total Diamond Cost', dTotalCost],
          [lang === 'th' ? 'ค่าแรงช่าง' : 'Labor Cost', parseFloat(laborCost) || 0],
        ].map(([l, v]) => (
          <View key={l} style={s.priceRow}><Text style={s.priceLabel}>{l}</Text><Text style={s.priceVal}>฿{fmt(v)}</Text></View>
        ))}
        <View style={[s.priceRow, { borderTopWidth: 0.5, borderTopColor: th.line2, marginTop: 8, paddingTop: 8 }]}>
          <Text style={s.totalLabel}>{t.totalCost}</Text>
          <Text style={s.totalVal}>฿{fmt(totalCost)}</Text>
        </View>
        <View style={s.sellingBox}>
          <Text style={s.fieldLabel}>{t.sellingPrice}</Text>
          <TextInput dataSet={{ hov: 'field' }} style={s.input} value={sellingPrice} onChangeText={setSellingPrice} keyboardType="numeric" placeholder="0" placeholderTextColor={th.faint} />
          <CheckBox on={showInCatalog} onChange={setShowInCatalog} label={t.showInCatalog} />
          {!!sellingPrice && totalCost > 0 && (
            <View style={s.profitRow}>
              <Text style={s.profitLabel}>{t.profit}</Text>
              <Text style={[s.profitVal, { color: parseFloat(sellingPrice) >= totalCost ? th.ok : th.danger }]}>
                ฿{fmt(parseFloat(sellingPrice) - totalCost)} ({((parseFloat(sellingPrice) - totalCost) / totalCost * 100).toFixed(1)}%)
              </Text>
            </View>
          )}
        </View>
      </Sec>

      </View>
      <View style={[s.colSide, !wide && s.colFull]}>

      {/* PHOTO */}
      <Sec>
        <SecHead icon="camera">{t.photoSection}</SecHead>
        {/* กริด 2x2 — ช่องที่มีรูปโชว์รูป ช่องว่างเป็นปุ่มเพิ่ม
            ดาว = รูปที่จะโชว์ในหน้าสต๊อก (ตอนบันทึกจะถูกย้ายไปเป็นรูปแรก) */}
        <View style={s.photoGrid}>
          {Array.from({ length: PHOTO_MAX }).map((_, i) => {
            const uri = photos[i];
            if (!uri) {
              const isNext = i === photos.length;
              return (
                <TouchableOpacity key={i} dataSet={{ hov: 'btn' }} disabled={!isNext}
                  onPress={() => setPhotoMenuOpen(true)}
                  style={[s.photoCell, s.photoCellEmpty, !isNext && s.photoCellIdle]}>
                  <MaterialCommunityIcons name={isNext ? 'plus' : 'image-outline'}
                    size={sc(18)} color={isNext ? th.dim : th.faint} />
                </TouchableOpacity>
              );
            }
            const isMain = i === Math.min(mainIdx, photos.length - 1);
            return (
              <View key={i} style={s.photoCell}>
                <Image source={{ uri }} style={s.photoCellImg} resizeMode="cover" />
                {isMain && <View style={s.photoMainTag}><Text style={s.photoMainTagText}>{t.photoMain}</Text></View>}
                <View style={s.photoCellBtns}>
                  <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => setMainIdx(i)} style={s.photoBtn}>
                    <MaterialCommunityIcons name={isMain ? 'star' : 'star-outline'}
                      size={sc(13)} color={isMain ? th.warn : th.brandOn} />
                  </TouchableOpacity>
                  <TouchableOpacity dataSet={{ hov: 'btn' }} style={s.photoBtn}
                    onPress={() => setPhotos(prev => {
                      const next = prev.filter((_, j) => j !== i);
                      // ลบรูปหลักทิ้ง → ให้รูปแรกที่เหลือเป็นหลักแทน
                      setMainIdx(m => (i === m ? 0 : i < m ? m - 1 : m));
                      return next;
                    })}>
                    <MaterialCommunityIcons name="trash-can" size={sc(13)} color={th.brandOn} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
        <Text style={s.photoGridNote}>
          {photoBusy === 'load'   ? t.photoLoading
         : photoBusy === 'resize' ? t.photoWorking
         : `${t.photoMax} · ${t.photoMainHint}`}
        </Text>
      </Sec>

      {/* VIDEO — 2 ช่อง · เลือกแล้วอัปโหลดทันที · บันทึกสินค้าเพื่อผูกคลิปกับสินค้า */}
      <Sec>
        <SecHead icon="video-outline">{t.videoSection}</SecHead>
        <View style={s.photoGrid}>
          {Array.from({ length: VIDEO_MAX }).map((_, i) => {
            const v = videos[i];
            if (!v) {
              const isNext = i === videos.length;
              return (
                <TouchableOpacity key={i} dataSet={{ hov: 'btn' }} disabled={!isNext} onPress={pickVideo}
                  accessibilityLabel={t.videoSection}
                  style={[s.photoCell, s.photoCellEmpty, !isNext && s.photoCellIdle]}>
                  <MaterialCommunityIcons name={isNext ? 'plus' : 'video-outline'}
                    size={sc(18)} color={isNext ? th.dim : th.faint} />
                </TouchableOpacity>
              );
            }
            const uploading = v.pct != null;
            return (
              <View key={v.key} style={s.photoCell}>
                {uploading ? (
                  <View style={s.videoBody}>
                    <ActivityIndicator color={th.brand} size="small" />
                    <Text style={s.videoText}>{t.videoUploading(v.pct)}</Text>
                  </View>
                ) : Platform.OS === 'web' ? (
                  // เว็บ: เล่นในช่องได้เลย (#t=0.1 ให้เห็นภาพเฟรมแรกแทนจอดำ)
                  createElement('video', {
                    src: `${v.preview || v.url}#t=0.1`, controls: true, playsInline: true, preload: 'metadata',
                    style: { width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#000', display: 'block' },
                  })
                ) : (
                  // มือถือ: ยังไม่มีตัวเล่นวิดีโอในแอป — กดแล้วเปิดคลิปด้วยตัวเล่นของเครื่อง
                  <TouchableOpacity dataSet={{ hov: 'btn' }} style={s.videoBody} onPress={() => Linking.openURL(v.url)}>
                    <MaterialCommunityIcons name="play-circle-outline" size={sc(30)} color={th.brand} />
                    <Text style={s.videoText} numberOfLines={2}>{v.name || t.videoOpen}</Text>
                  </TouchableOpacity>
                )}
                {!uploading && (
                  <View style={s.photoCellBtns}>
                    <TouchableOpacity dataSet={{ hov: 'btn' }} style={s.photoBtn} accessibilityLabel="remove video"
                      onPress={() => setVideos(list => list.filter(x => x.key !== v.key))}>
                      <MaterialCommunityIcons name="trash-can" size={sc(13)} color={th.brandOn} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>
        {!!videoErr && <Text style={s.videoErr}>{videoErr}</Text>}
        <Text style={s.photoGridNote}>{t.videoNote}</Text>
      </Sec>

      {/* ตัวอย่างป้ายสินค้า — เปลี่ยนตามที่พิมพ์ทันที */}
      <Sec>
        <View style={s.tagHead}>
          <SecHead icon="tag-outline">{t.tagSection}</SecHead>
          <Text style={s.tagSize}>{t.tagSize}</Text>
        </View>
        <View style={s.tagStage}>
          <TagPreview product={previewProduct} lang={lang} />
        </View>
        <Text style={s.tagNote}>{t.tagNote}</Text>
      </Sec>

      {/* SAVE */}
      <View style={s.saveRow}>
        <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={handleSave} disabled={saving}
          style={[s.saveBtn, { flex: 1, marginBottom: 0, opacity: saving ? 0.7 : 1 }]}>
          {saving ? <ActivityIndicator color={th.brandOn} size="small" /> : <MaterialCommunityIcons name="check" size={sc(18)} color={th.brandOn} />}
          <Text style={s.saveBtnText}>{saving ? t.saving : (isEdit ? t.updateBtn : t.saveBtn(skuLabel))}</Text>
        </TouchableOpacity>
        {!isEdit && (
          <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={clearForm} style={s.clearBtn}>
            <Text style={s.clearBtnText}>{t.clearForm}</Text>
          </TouchableOpacity>
        )}
      </View>

      </View>
      </View>

      {/* PHOTO MENU */}
      <ShellModal visible={photoMenuOpen} transparent animationType="slide" onRequestClose={() => setPhotoMenuOpen(false)}>
        <TouchableOpacity dataSet={{ hov: 'btn' }} style={s.bottomSheetOverlay} onPress={() => setPhotoMenuOpen(false)} activeOpacity={1}>
          <View style={s.bottomSheet}>
            <View style={s.sheetHandle} />
            <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => pickPhoto(true)} style={s.sheetBtn}>
              <MaterialCommunityIcons name="camera" size={sc(18)} color={th.brand} />
              <Text style={s.sheetBtnText}>{t.photoTakeNew}</Text>
            </TouchableOpacity>
            <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={() => pickPhoto(false)} style={s.sheetBtn}>
              <MaterialCommunityIcons name="image" size={sc(18)} color={th.brand} />
              <Text style={s.sheetBtnText}>{t.photoGalleryMulti}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </ShellModal>

      {/* ── เด้งถามปริ้นป้าย tag หลังบันทึกสินค้า ─────────────────── */}
      {/* transparent = วางทับพื้นที่เนื้อหาเฉย ๆ เมนูซ้ายยังกดได้ (ดู ShellModal.jsx) */}
      <ShellModal visible={!!tagAsk} transparent animationType="fade" onRequestClose={() => setTagAsk(null)}>
        <View style={s.tagAskWrap}>
          <TouchableOpacity style={s.tagAskBackdrop} activeOpacity={1} onPress={() => setTagAsk(null)} />
          <View style={s.tagAskCard}>
            <Text style={s.tagAskTitle}>{t.tagAskTitle}</Text>
            <Text style={s.tagAskSub}>{t.tagAskSub}</Text>

            <View style={s.tagAskStage}>
              {!!tagAsk && <TagPreview product={tagAsk} lang={lang} />}
            </View>

            <View style={s.tagAskCopies}>
              <Text style={s.tagAskCopiesLabel}>{t.tagCopies}</Text>
              <TouchableOpacity dataSet={{ hov: 'btn' }} style={s.tagAskStep}
                onPress={() => setTagCopies(n => Math.max(1, n - 1))}>
                <Text style={s.tagAskStepText}>−</Text>
              </TouchableOpacity>
              <Text style={s.tagAskCount}>{tagCopies}</Text>
              <TouchableOpacity dataSet={{ hov: 'btn' }} style={[s.tagAskStep, s.tagAskStepPlus]}
                onPress={() => setTagCopies(n => Math.min(99, n + 1))}>
                <Text style={[s.tagAskStepText, { color: th.brand }]}>+</Text>
              </TouchableOpacity>
            </View>

            <View style={s.tagAskBtns}>
              <TouchableOpacity dataSet={{ hov: 'btn' }} style={s.tagAskClose} onPress={() => setTagAsk(null)}>
                <Text style={s.tagAskCloseText}>{t.tagCloseBtn}</Text>
              </TouchableOpacity>
              <TouchableOpacity dataSet={{ hov: 'btn' }} style={s.tagAskPrint} activeOpacity={0.85}
                onPress={() => { printTags([{ ...tagAsk, copies: tagCopies }]); setTagAsk(null); }}>
                <MaterialCommunityIcons name="printer" size={sc(16)} color={th.brandOn} />
                <Text style={s.tagAskPrintText}>{t.tagPrintBtn}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ShellModal>

    </>
  );
}

const baseStyles = (th) => ({
  errBox:  { backgroundColor: th.soft, borderWidth: 0.5, borderColor: th.line3, borderRadius: 8, padding: 10, marginBottom: 10 },
  errText: { fontSize: 12, color: th.danger },
  okBox:   { backgroundColor: th.soft, borderWidth: 1, borderColor: th.hair, borderRadius: 8, padding: 10, marginBottom: 10 },
  okText:  { fontSize: 12, color: th.brand2 },
  sec:     { backgroundColor: th.card, borderRadius: 12, borderWidth: 0.5, borderColor: th.line, padding: 12, marginBottom: 10 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  secHeadText: { fontSize: 11, fontWeight: '500', letterSpacing: 1.5 },
  field: { marginBottom: 8 },
  fieldLabel: { fontSize: 11, color: th.muted2, marginBottom: 3 },
  input: { backgroundColor: th.bg, borderWidth: 0.5, borderColor: th.line, borderRadius: 8, padding: 9, fontSize: 13, fontWeight: '500', color: th.ink },
  skuRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  skuPrefix: { backgroundColor: th.brandBg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  skuPrefixText: { fontSize: 12, fontWeight: '500', color: th.brandOn },
  skuHash: { fontSize: 16, fontWeight: '500', color: th.brand },
  // flex:1 → flex-basis 0 ทำให้ <input> ไม่ไปใช้ความกว้าง default ของเบราว์เซอร์
  skuNum: { flex: 1, minWidth: 0, paddingVertical: 4, paddingHorizontal: 0,
            fontSize: 16, fontWeight: '500', color: th.brand, textAlign: 'center' },
  skuBtn: { backgroundColor: th.bg, borderWidth: 0.5, borderColor: th.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  skuBtnPlus: { backgroundColor: th.soft },
  skuBtnText: { fontSize: 12, color: th.muted2 },
  photo: { width: '100%', height: 160, borderRadius: 10, borderWidth: 0.5, borderColor: th.line },
  photoOverlay: { position: 'absolute', top: 8, right: 8, flexDirection: 'row', gap: 6 },
  photoBtn: { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 7, width: 28, height: 28, justifyContent: 'center', alignItems: 'center' },
  photoPlaceholder: { backgroundColor: th.bg, borderRadius: 10, borderWidth: 0.5, borderStyle: 'dashed', borderColor: th.line3, height: 72, justifyContent: 'center', alignItems: 'center', gap: 6, flexDirection: 'row' },
  photoHint: { fontSize: 12, color: th.dim },

  // กริดรูป 2x2
  photoGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoCell:     { width: '47.5%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden',
                   borderWidth: 0.5, borderColor: th.line, backgroundColor: th.bg },
  photoCellImg:  { width: '100%', height: '100%' },
  photoCellEmpty:{ borderStyle: 'dashed', borderColor: th.line3, alignItems: 'center', justifyContent: 'center' },
  photoCellIdle: { borderColor: th.hair },
  photoCellBtns: { position: 'absolute', top: 6, right: 6, flexDirection: 'row', gap: 5 },
  photoMainTag:  { position: 'absolute', bottom: 6, left: 6, backgroundColor: 'rgba(140,27,47,0.9)',
                   borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  photoMainTagText: { fontSize: 9.5, fontWeight: '700', color: th.brandOn },
  photoGridNote: { fontSize: 10.5, color: th.muted, marginTop: 8, lineHeight: 15 },
  // ช่องวิดีโอ (ใช้กรอบเดียวกับช่องรูป)
  videoBody: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 6 },
  videoText: { fontSize: 10.5, color: th.muted2, textAlign: 'center' },
  videoErr:  { fontSize: 11, color: th.danger, marginTop: 8, lineHeight: 16 },
  catChip: { borderWidth: 0.5, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  catChipText: { fontSize: 11 },
  metalTabs: { flexDirection: 'row', borderRadius: 10, overflow: 'hidden', borderWidth: 0.5, borderColor: th.line, marginBottom: 12 },
  metalTab: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  metalTabText: { fontSize: 13, fontWeight: '500' },
  metalBox: { borderRadius: 10, borderWidth: 0.5, padding: 12 },
  costBox: { borderRadius: 10, borderWidth: 0.5, padding: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  costBoxLabel: { fontSize: 12, fontWeight: '500' },
  costBoxValue: { fontSize: 16, fontWeight: '500' },
  diamondBox: { backgroundColor: th.bg, borderRadius: 10, borderWidth: 0.5, borderColor: th.line, padding: 10, marginBottom: 8 },
  diamondHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  diamondTitle: { fontSize: 10, fontWeight: '500', color: th.brand, letterSpacing: 1 },
  dInput: { backgroundColor: th.soft, borderColor: th.line },
  certRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cbRow:   { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 9 },
  cbBox:   { width: 16, height: 16, borderRadius: 4, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  cbLabel: { fontSize: 12, fontWeight: '500' },
  toggle: { width: 36, height: 20, borderRadius: 10, position: 'relative' },
  toggleKnob: { position: 'absolute', top: 2, width: 16, height: 16, borderRadius: 8, backgroundColor: th.card },
  toggleLabel: { fontSize: 12, fontWeight: '500' },
  certBox: { backgroundColor: th.bg, borderRadius: 10, borderWidth: 0.5, borderColor: th.line, padding: 10, marginBottom: 8 },
  certLabRow: { flexDirection: 'row', borderRadius: 8, overflow: 'hidden', borderWidth: 0.5, borderColor: th.line, marginBottom: 8 },
  certLabBtn: { flex: 1, paddingVertical: 9, alignItems: 'center' },
  certLabText: { fontSize: 13, fontWeight: '500' },
  removeBtn: { width: 22, height: 22, borderRadius: 11, backgroundColor: th.soft, borderWidth: 0.5, borderColor: th.line3, justifyContent: 'center', alignItems: 'center' },
  addDiamondBtn: { borderWidth: 0.5, borderStyle: 'dashed', borderColor: th.line, borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: th.bg },
  addDiamondText: { fontSize: 12, color: th.brand },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  priceLabel: { fontSize: 13, color: th.dim },
  priceVal:   { fontSize: 13, fontWeight: '500', color: th.ink },
  totalLabel: { fontSize: 13, fontWeight: '500', color: th.brand },
  totalVal:   { fontSize: 16, fontWeight: '500', color: th.brand },
  sellingBox: { backgroundColor: th.bg, borderRadius: 8, padding: 10, marginTop: 8 },
  profitRow:  { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  profitLabel:{ fontSize: 12, color: th.ok },
  profitVal:  { fontSize: 12, fontWeight: '500' },
  cols:       { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  colsNarrow: { flexDirection: 'column', alignItems: 'stretch', gap: 0 },
  colMain:    { flexGrow: 1.5, flexShrink: 1, flexBasis: 420, minWidth: 0 },
  colSide:    { flexGrow: 1, flexShrink: 1, flexBasis: 330, minWidth: 0 },
  colFull:    { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: '100%', alignSelf: 'stretch' },
  tagHead:    { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  tagSize:    { fontSize: 10.5, color: th.muted },
  tagStage:   { backgroundColor: th.bg, borderWidth: 1, borderColor: th.hair, borderRadius: 10, padding: 12, alignItems: 'center' },
  tagNote:    { fontSize: 10.5, color: th.muted, marginTop: 8, lineHeight: 15 },

  // popup ถามปริ้นป้าย tag หลังบันทึก
  tagAskWrap:     { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  tagAskBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(44,16,21,0.42)' },
  tagAskCard:     { width: '100%', maxWidth: 420, backgroundColor: th.bg, borderRadius: 16, padding: 18,
                    borderWidth: 0.5, borderColor: th.line },
  tagAskTitle:    { fontSize: 15, fontWeight: '700', color: th.brand },
  tagAskSub:      { fontSize: 12, color: th.muted, marginTop: 3 },
  tagAskStage:    { alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  tagAskCopies:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tagAskCopiesLabel: { fontSize: 12, color: th.ink, flex: 1 },
  tagAskStep:     { width: 34, height: 34, borderRadius: 9, backgroundColor: th.card, borderWidth: 0.5,
                    borderColor: th.line3, alignItems: 'center', justifyContent: 'center' },
  tagAskStepPlus: { backgroundColor: th.soft },
  tagAskStepText: { fontSize: 16, fontWeight: '700', color: th.muted },
  tagAskCount:    { fontSize: 15, fontWeight: '700', color: th.brand, minWidth: 30, textAlign: 'center' },
  tagAskBtns:     { flexDirection: 'row', gap: 8, marginTop: 16 },
  tagAskClose:    { flex: 1, height: 44, borderRadius: 11, backgroundColor: th.card, borderWidth: 0.5,
                    borderColor: th.line3, alignItems: 'center', justifyContent: 'center' },
  tagAskCloseText:{ fontSize: 13, fontWeight: '500', color: th.muted },
  tagAskPrint:    { flex: 2, height: 44, borderRadius: 11, backgroundColor: th.brandBg, flexDirection: 'row',
                    alignItems: 'center', justifyContent: 'center', gap: 7 },
  tagAskPrintText:{ fontSize: 13, fontWeight: '700', color: th.brandOn },
  saveRow:    { flexDirection: 'row', gap: 8, marginBottom: 10 },
  clearBtn:   { justifyContent: 'center', borderWidth: 1, borderColor: th.line, backgroundColor: th.card, borderRadius: 14, paddingHorizontal: 16 },
  clearBtnText: { fontSize: 13, fontWeight: '600', color: th.brand },
  saveBtn: { backgroundColor: th.brandBg, borderRadius: 14, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10 },
  saveBtnText: { fontSize: 15, fontWeight: '500', color: th.brandOn },
  bottomSheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  bottomSheet: { backgroundColor: th.card, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 14, paddingBottom: 30 },
  sheetHandle: { width: 36, height: 4, backgroundColor: th.softer, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  sheetBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: 0.5, borderBottomColor: th.hair },
  sheetBtnText: { fontSize: 13, color: th.ink },
  modal: { flex: 1, backgroundColor: th.card, padding: 16 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 16, fontWeight: '500', color: th.brand },
  modalSearch: { backgroundColor: th.bg, borderWidth: 0.5, borderColor: th.line, borderRadius: 10, padding: 10, fontSize: 14, color: th.ink, marginBottom: 10 },
  stockRow: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 0.5, borderBottomColor: th.hair },
});
