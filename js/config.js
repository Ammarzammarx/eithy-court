// قائمة الشخصيات: أضف سطراً (ومجلداً في assets) لشخصية جديدة. locked = خانة قادمة
export const CHARS = {
  violet:    { name: 'Violet',    color: '#7F9BD1' },
  marcille:  { name: 'Marcille',  color: '#8FBF8A' },
  aldebaran: { name: 'Aldebaran', color: '#C98B4E' },
  lelouch:   { name: 'Lelouch',   color: '#9B72C9' },
  slot5:     { name: 'قريباً', locked: true },
  slot6:     { name: 'قريباً', locked: true },
};
export const EITHY = 4;
export const VERSION = 'v0.2.0-lobby';
// حدود الحركة داخل الساحة
export const BOUNDS = { minX: 18, maxX: 1182, minY: 20, maxY: 794 };
export const WORLD = { w: 1200, h: 800 };
export const MINIGAMES = [
  { id: 'dance', title: 'Dance for Your Mistress' },
  { id: 'shoes', title: "Clean the Lady's Shoes" },
  { id: 'slave', title: 'The Best Slave' },
  { id: 'fear',  title: 'Your Delicious Fear' },
  { id: 'witness', title: 'العبيد تحقق والسيدة تشاهد', locked: true, note: 'لعبة تحقيق قادمة، ما زالت قيد التحضير.' },
];
export const DIFFICULTY = { easy: 'سهل', normal: 'عادي', hard: 'صعب' };
export const SPEED = { off: 'مطفأ', armed: 'جاهز للتفعيل', on_start: 'من البداية' };
