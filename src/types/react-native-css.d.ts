import type { ComponentProps, ComponentPropsWithRef, ComponentType } from 'react';
import type { ReactComponent } from 'react-native-css';

declare module 'react-native-css' {
  interface Styled {
    // 顶层映射只需检查属性名。递归枚举动画组件的所有嵌套路径会触发 TS2589/TS2590。
    // 嵌套路径及复杂的映射配置仍由库原有的重载处理。
    <C extends ReactComponent, const M extends Record<string, keyof ComponentProps<C> & string>>(
      component: C,
      mapping: M,
    ): ComponentType<ComponentPropsWithRef<C> & Partial<Record<keyof M, string>>>;
  }
}
