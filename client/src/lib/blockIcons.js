import {
  FiLayout, FiStar, FiType, FiAlignLeft, FiImage, FiHexagon, FiMousePointer, FiSquare, FiColumns, FiCheckCircle, FiBarChart2,
  FiMessageCircle, FiList, FiPercent, FiMessageSquare, FiGrid, FiEdit3, FiLink, FiMinus, FiMoreHorizontal, FiAlignCenter, FiCode,
} from 'react-icons/fi';

// One icon per editor block (shown in the "Add blocks" palette).
export const BLOCK_ICONS = {
  header: FiLayout, hero: FiStar, heading: FiType, text: FiAlignLeft, image: FiImage, icon: FiHexagon, button: FiMousePointer,
  card: FiSquare, columns: FiColumns, steps: FiCheckCircle, stats: FiBarChart2, testimonial: FiMessageCircle, list: FiList,
  coupon: FiPercent, quote: FiMessageSquare, table: FiGrid, signature: FiEdit3, social: FiLink, divider: FiMinus,
  spacer: FiMoreHorizontal, footer: FiAlignCenter, html: FiCode,
};
