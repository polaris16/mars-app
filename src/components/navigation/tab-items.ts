import { Compass, House, MessagesSquare, User, type LucideIcon } from 'lucide-react-native';

export const mainTabs = [
  {
    name: 'index',
    title: '首页',
    icon: House,
    sf: 'house.fill',
  },
  {
    name: 'discover',
    title: '发现',
    icon: Compass,
    sf: 'safari.fill',
  },
  {
    name: 'message',
    title: '消息',
    icon: MessagesSquare,
    sf: 'bubble.left.and.bubble.right.fill',
  },
  {
    name: 'profile',
    title: '我的',
    icon: User,
    sf: 'person.fill',
  },
] as const satisfies readonly {
  name: string;
  title: string;
  icon: LucideIcon;
  sf: string;
}[];
