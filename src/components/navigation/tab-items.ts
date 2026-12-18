import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

type IonName = ComponentProps<typeof Ionicons>['name'];

export const mainTabs = [
  {
    name: 'index',
    title: '首页',
    ionDefault: 'home-outline',
    ionSelected: 'home',
    sfDefault: 'house',
    sfSelected: 'house.fill',
  },
  {
    name: 'discover',
    title: '发现',
    ionDefault: 'compass-outline',
    ionSelected: 'compass',
    sfDefault: 'safari',
    sfSelected: 'safari.fill',
  },
  {
    name: 'message',
    title: '消息',
    ionDefault: 'chatbubbles-outline',
    ionSelected: 'chatbubbles',
    sfDefault: 'bubble.left.and.bubble.right',
    sfSelected: 'bubble.left.and.bubble.right.fill',
  },
  {
    name: 'profile',
    title: '我的',
    ionDefault: 'person-outline',
    ionSelected: 'person',
    sfDefault: 'person',
    sfSelected: 'person.fill',
  },
] as const satisfies readonly {
  name: string;
  title: string;
  ionDefault: IonName;
  ionSelected: IonName;
  sfDefault: string;
  sfSelected: string;
}[];
