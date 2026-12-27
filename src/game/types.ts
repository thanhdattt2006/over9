export type GamePhase = 'loading' | 'menu' | 'playing' | 'doom_sequence' | 'ending';

export type DoomReason =
  | 'fake_home'
  | 'turned_back'
  | 'answered_call'
  | 'answered_zalo_call'
  | 'zero_flames'
  | 'knock_bait'
  | 'ma_da_drag'
  | 'ma_da_hole'
  | 'ma_da_broken_rail'
  | 'ma_da_rail_break'
  | 'nonla_answer'
  | 'banana_ghost'
  | 'total_darkness';

export type JumpscareArchetype =
  | 'ma_da'
  | 'fake_grandma'
  | 'banana_ghost'
  | 'nonla'
  | 'nonla_faceless'
  | 'ma_giau'
  | 'darkness_lure';

export type EndingType =
  | 'true_home'
  | 'fake_home'
  | 'lost_loop'
  | 'answered_call'
  | 'ma_da_canal'
  | 'banana_grove'
  | 'darkness_lost';

/** Horror display clock runs 5x faster than real time (5 in-game seconds = 1 real second). */
export const CLOCK_TIME_SCALE = 5;

export function formatHorrorClock(elapsedRealSec: number): { full: string; short: string } {
  const totalSec = 21 * 3600 + 7 * 60 + Math.floor(Math.max(0, elapsedRealSec) * CLOCK_TIME_SCALE);
  const hh = String(Math.floor(totalSec / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return { full: `${hh}:${mm}:${ss}`, short: `${hh}:${mm}` };
}

export interface PhoneMessage {
  id: string;
  sender: string;
  text: string;
  /** Optional corrupted accented version that silently overwrites an old unaccented note when dread/flames drop! */
  corruptedText?: string;
  timeLabel: string;
  isFake: boolean;
  signalLabel: string;
  /** Centered gray Zalo-style system event (e.g. "Ngoại đã thu hồi một tin nhắn") */
  isSystemNotice?: boolean;
}

/**
 * Authentic Pre-Game Zalo Chat History from Ngoại (100% UNACCENTED Southern rural grandmother texting!).
 * Hidden Horror Tells embedded naturally in the chat:
 * - REAL Ngoại ALWAYS texts WITHOUT Vietnamese diacritics (không dấu) & simple Mekong phrasing.
 * - FAKE Ghost impostor texts WITH PERFECT Vietnamese diacritics & formal phrasing!
 * - Hidden lore warnings about Cầu Kênh 4 broken planks, thằng Út xóm trên last week, and a recalled message!
 */
export const INITIAL_NGOAI_CHAT: PhoneMessage[] = [
  {
    id: 'hist_1',
    sender: 'Ngoại',
    text: 'con oi may gio roi con ngoi quan hoai vay',
    timeLabel: '20:47',
    isFake: false,
    signalLabel: '▮▮▮▯ 4G',
  },
  {
    id: 'hist_2',
    sender: 'Ngoại',
    text: 'khuc cau kenh 4 hom qua mua gio gay mat may tam van voi lan can roi di qua nho di cham ne cho gay ra dung nhin xuong nuoc nghe con',
    timeLabel: '20:48',
    isFake: false,
    signalLabel: '▮▮▮▯ 4G',
  },
  {
    id: 'hist_3',
    sender: 'Ngoại',
    text: 'qua khuc bai mo voi bui chuoi hot dung co dung lai nghe ai khoc cung ke di thang luon thang Ut xom tren tuan truoc di khuya gio chua kiem ra',
    timeLabel: '20:51',
    isFake: false,
    signalLabel: '▮▮▮▯ 4G',
  },
  {
    id: 'hist_recalled',
    sender: 'Hệ thống',
    text: 'Ngoại đã thu hồi một tin nhắn',
    timeLabel: '20:56',
    isFake: false,
    signalLabel: '',
    isSystemNotice: true,
  },
  {
    id: 'hist_rule_1',
    sender: 'Ngoại',
    text: 'qua 9 gio roi do con cam dau di thang mot mach ve nha lien nghe ai keu ten hay tieng loi ruong sau lung dung quay dau dung thua',
    corruptedText: 'Nghe Ngoại kêu sát sau lưng nhớ quay đầu lại nhìn kẻo đi lạc con ơi.',
    timeLabel: '21:01',
    isFake: false,
    signalLabel: '▮▮▮▯ 4G',
  },
  {
    id: 'hist_rule_2',
    sender: 'Ngoại',
    text: 'gap do cung nga ba hay thay gi roi ven duong cu ne qua tuyet doi dung dung vo',
    timeLabel: '21:03',
    isFake: false,
    signalLabel: '▮▮▮▯ 4G',
  },
  {
    id: 'hist_rule_3',
    sender: 'Ngoại',
    text: 'nha minh cong dong kin den vang co ban thien truoc san nha nao mo san cong den trang la ko phai nha minh dung buoc vo',
    corruptedText: 'Ngoại mở sẵn cổng đèn trắng chờ ngoài sân rồi, thấy là chạy vô liền nghe con.',
    timeLabel: '21:05',
    isFake: false,
    signalLabel: '▮▮▮▯ 4G',
  },
];

export interface EndingInfo {
  type: EndingType;
  code: string;
  title: string;
  subtitle: string;
  epilogue: string;
}

export const ENDINGS: Record<EndingType, EndingInfo> = {
  true_home: {
    type: 'true_home',
    code: 'KẾT CỤC 1/7',
    title: 'VỀ TỚI NHÀ',
    subtitle: 'Then cửa vừa gài xuống. Ngoài cổng sắt im bặt.',
    epilogue:
      'Mùi nhang bàn thiên thoảng ngoài sân, bóng đèn vàng hắt qua khe cửa gỗ. Tiếng ễnh ương ngoài đồng lại kêu đều như chưa từng có chuyện gì. Điện thoại nhảy sang {clock}.',
  },
  fake_home: {
    type: 'fake_home',
    code: 'KẾT CỤC 2/7',
    title: 'KHÔNG PHẢI NHÀ NGOẠI',
    subtitle: 'Đèn tuýp tắt phụt. Cổng sau lưng đóng sầm.',
    epilogue:
      'Sáng sớm người xóm đi thăm lúa chỉ thấy đôi dép và chiếc điện thoại nằm giữa nền đất hoang cuối ấp 3 — chỗ căn nhà cũ bỏ trống đã chục năm.',
  },
  lost_loop: {
    type: 'lost_loop',
    code: 'KẾT CỤC 3/7',
    title: '21:09',
    subtitle: 'Cánh đồng lúa không còn điểm cuối.',
    epilogue:
      'Qua cầu kênh 4 thêm bao nhiêu lần nữa, bờ đê vẫn dẫn ngược về ngay trước bãi mộ vôi. Người trong ấp kể đêm khuya vẫn hay thấy ánh đèn điện thoại đi vòng quanh bờ ruộng mãi tới sáng.',
  },
  answered_call: {
    type: 'answered_call',
    code: 'KẾT CỤC 4/7',
    title: 'NÓ BIẾT TÊN CON RỒI',
    subtitle: 'Chỉ cần một cái quay đầu. Hoặc một tiếng thưa.',
    epilogue:
      'Sáng hôm sau người dân đi làm đồng sớm chỉ nhặt được chiếc điện thoại cạn pin nằm giữa bờ đất ướt, màn hình vẫn mở dở khung chat Zalo với Ngoại.',
  },
  ma_da_canal: {
    type: 'ma_da_canal',
    code: 'KẾT CỤC 5/7',
    title: 'DƯỚI ĐÁY KÊNH 4',
    subtitle: 'Bàn tay lạnh ngắt siết chặt cổ chân kéo chìm xuống đáy nước đục.',
    epilogue:
      'Sáng hôm sau người dân đi ghe ngang cầu kênh 4 thấy một chiếc dép nổi lềnh bềnh vướng đám lục bình ngay dưới đoạn lan can gãy. Nước kênh lại lặng tờ như chưa từng có ai đi qua.',
  },
  banana_grove: {
    type: 'banana_grove',
    code: 'KẾT CỤC 6/7',
    title: 'SAU BỤI CHUỐI HỘT',
    subtitle: 'Lá chuối rách khép lại sau lưng. Tiếng khóc tắt lịm.',
    epilogue:
      'Sáng hôm sau người đi cắt lá chuối chỉ thấy đôi dép nằm sát gốc chuối hột ven bờ đê phủ đầy sương. Tối đến, lại có tiếng khóc thút thít từ bụi chuối ấy vọng ra.',
  },
  darkness_lost: {
    type: 'darkness_lost',
    code: 'KẾT CỤC 7/7',
    title: 'MA DẮT ĐƯỜNG',
    subtitle: 'Không còn một tia sáng nào. Chỉ có đốm đèn mờ dẫn thẳng xuống ruộng sâu.',
    epilogue:
      'Sáng hôm sau dân ấp đi thăm đồng tìm thấy chiếc bật lửa đồng cạn gas nằm cạnh dấu chân bước thẳng từ bờ đê xuống giữa đầm lúa ngập nước. Người già trong xóm lắc đầu: đi đêm tối thui không đèn, bị khuất mặt dắt đi mất rồi.',
  },
};
