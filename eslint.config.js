// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const noClassName = {
  selector: "JSXAttribute[name.name=/^(className|surfaceClassName)$/]",
  message: 'src/ 使用 createStyles + Typography + 颜色角色，不写 className（见 DESIGN.md「样式写法」）。',
};

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    // Gluestack components use NativeWind internally; keep the app's styling rules on their consumers.
    ignores: ['src/components/ui/gluestack/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/components/ui/gluestack/icon',
              importNames: ['Icon'],
              message: '图标使用 @expo/vector-icons；这里只引入传给 CheckboxIcon 等表单控件的图形。',
            },
          ],
          patterns: [
            {
              group: [
                '@/components/ui/gluestack/*',
                '!@/components/ui/gluestack/input',
                '!@/components/ui/gluestack/checkbox',
                '!@/components/ui/gluestack/modal',
                '!@/components/ui/gluestack/bottomsheet',
                '!@/components/ui/gluestack/icon',
                '!@/components/ui/gluestack/liquid-glass',
                '!@/components/ui/gluestack/gluestack-ui-provider',
              ],
              message: 'src/ 只使用 gluestack 的 Input、Checkbox、Modal、BottomSheet；按钮和底部弹层使用 src/components/ui/common 中的共享组件。新增 gluestack 组件前先更新 DESIGN.md「组件与维护」和这里的允许列表。',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        noClassName,
        {
          selector: 'Literal[value=/^#([0-9A-Fa-f]{3,4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/]',
          message: '颜色通过 usePalette() / createStyles() 取角色色值，新角色先加到 DESIGN.md 颜色表和 src/constants/colors.ts。',
        },
      ],
    },
  },
  {
    files: ['src/constants/colors.ts'],
    rules: {
      'no-restricted-syntax': ['error', noClassName],
    },
  },
]);
