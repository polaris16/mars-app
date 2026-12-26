# 美刻 App 设计规范

## 范围与实现

本规范适用于 Expo / React Native App 的所有页面，以及这些页面使用的共享组件：启动页、登录与引导、首页、发现、消息、我的、录音、记录列表、图片和弹窗，也包括开发调试页。以 Apple iOS Human Interface Guidelines（HIG）为依据。组件选型遵循两步原则：**标准交互控件优先使用 gluestack UI**（`Button`、`Input`、`Textarea`、`Checkbox`、`Radio`、`Spinner`、`Avatar`、`Link`、`Divider`、`Modal`、`BottomSheet` 等）；**当 gluestack UI 无法满足特殊样式、材质或平台交互时**（如 Apple Liquid Glass、`ContentSurface` 内容层、原生 `ActionMenu`、波形与插画），再使用 `src/components/ui/common/` 或业务自定义样式。组件库本身不保证符合 iOS 规范，字体、颜色角色和无障碍仍以本规范为准。

核对日期：2026-12-14。本文区分 Apple 指南、本 App 的视觉约定和当前实现差距。自定义字号强调、48pt 输入框、左对齐标题、浅灰画布等是项目选择，不是 Apple 对所有 App 的强制要求；更新本文不等于当前 App 已通过无障碍或原生体验验收。

字体规则的唯一代码来源为 `src/constants/typography.ts`。页面通过 `Typography` 引用字号、行高和字重；`DarkButton` 等共享组件与 gluestack 的 `InputField` 也遵循此规则。不要在页面新增任意字号，或依赖 Tailwind 默认的 rem 字号来表达本规范。

以下以 iOS 默认的 Large 文字大小档位为基准，记录当前 App 的 token。文字放大由系统设置控制；表中字号不是固定物理像素，也不是要求每种文字都使用正文大小。

## 字体层级

| Token | 基准字号 | 基准行高 | App 字重 | App 用途 |
| --- | ---: | ---: | --- | --- |
| `largeTitle` | 34 | 41 | Bold / 700 | 顶层页面大标题、启动页产品名、录音计时器 |
| `title1` | 28 | 34 | Bold / 700 | 登录与引导页标题、首页宣传标题 |
| `title2` | 22 | 28 | Bold / 700 | 区块标题、个人资料卡片标题 |
| `title3` | 20 | 25 | Semibold / 600 | 次级标题、日期选择器数值；启动页副标题使用 Regular |
| `headline` | 17 | 22 | Semibold / 600 | 导航栏标题、列表标题、主要按钮和弹窗标题 |
| `body` | 17 | 22 | Regular / 400 | 正文、输入内容、菜单及普通操作 |
| `callout` | 16 | 21 | Regular / 400 | 需要弱于正文的补充内容 |
| `subhead` | 15 | 20 | Regular / 400 | 话题摘要、页面副标题、次要描述、表单标签 |
| `subheadEmphasized` | 15 | 20 | Semibold / 600 | 兴趣选项、辅助操作、需要强调的次要内容 |
| `footnote` | 13 | 18 | Regular / 400 | 时间、录音参数、错误说明、协议和操作提示 |
| `footnoteEmphasized` | 13 | 18 | Semibold / 600 | 分组说明、紧凑辅助操作和强调的时间信息 |
| `caption1` | 12 | 16 | Regular / 400 | 今日精选、数量、文件名、音质标签 |
| `caption1Emphasized` | 12 | 16 | Semibold / 600 | 选中数量和强调的状态标签 |
| `caption2` | 11 | 13 | Medium / 500 | 自定义 TabBar 标签，普通页面内容不使用 |

表中字号和基准行高与 Apple 的 iOS Large 档位对应，字重和用途映射是本 App 的设计约定。Apple 表中 Large Title、Title 1 / 2 / 3 的基础字重为 Regular，可采用相应的强调字重；本 App 使用 Bold / Semibold。`caption2` 的 Medium 是项目选择，Apple 基础样式为 Regular，原生 TabBar 的实际标签样式仍由系统决定。`Emphasized` 不新增字号层级，只改变字重。参见 [Apple Typography](https://developer.apple.com/design/human-interface-guidelines/typography)。

17pt 是 iOS 推荐的默认文字尺寸，11pt 是指南列出的最小参考值，不能把 11pt 当作通用正文尺寸。当前 App 对普通页面内容采用至少 12pt 的约定；重要信息优先使用 `body` 或更大的语义层级。

### 字体与单位

- 使用平台系统字体；iOS 自动使用系统支持的中英文字形，不嵌入或硬编码 SF Pro 字体文件。代码块使用系统等宽字体 `MonospaceFont`，计时数字使用等宽数字 `fontVariant: ['tabular-nums']`。
- React Native 的 `fontSize` / `lineHeight` 使用无单位逻辑数值。在 iOS 默认字体缩放下，可直接按 Apple 的 pt 数值设置，例如 `fontSize: 17`。
- 使用本规范时引用 `Typography` 中的 token；业务代码的样式写法见「组件与维护」中的「样式写法」。
- 不设置全局字体家族或字重来覆盖原生控件。原生 iOS TabBar 的标签字号、行高与字重交给系统管理；只设置选中及未选中的颜色。

硬编码基准 `fontSize` / `lineHeight` 不等于完整复刻原生文本样式。`dynamicTypeRamp` 指定缩放参考样式，`allowFontScaling` 控制字体缩放；必须共同检查实际显示。自定义 `fontWeight` 也不代表已自动适配系统“粗体文本”设置。

### 页面映射

- 启动页：产品名“美刻”是唯一主标题，使用 `largeTitle`（34 / 41 / 700）；“此刻，即美好”为副标题，使用 `title3` 的字号和行高（20 / 25），字重 Regular / 400；“M · 陪伴 · 温暖 · 喜悦”为解释说明，使用 `subhead`（15 / 20 / 400）及次要文字色。Logo 和产品名归为一组，副标题与说明归为一组，组间距 32pt、说明间距 12pt；Logo 图片自带透明边，按显示效果让图形与产品名相距约 20pt，组内距离要明显小于组间距；小屏和大字体下允许换行、增高和滚动。启动页约 1.2 秒后进入下一页（入场动画 0.65 秒，再停留约半秒），不为展示品牌延长停留；登录状态还没读完时才继续等待。这是基于 iOS 语义字体建立的品牌层级映射，不是 Apple 规定的固定启动页模板。[Apple Launching](https://developer.apple.com/design/human-interface-guidelines/launching)
- 首页、发现、消息、我的是同一级 Tab 入口：顶部标题统一使用 `largeTitle`（34 / 41 / 700），有副标题时使用 `subhead`（15 / 20 / 400），标题与副标题间距为 6。首页的标题是“首页”，与 Tab 名称一致；页面标题说明当前内容，不用产品名“美刻”，副标题仍是“此刻，即美好”。
- 首页：宣传标题 `title1`，推荐话题标题 `title2`，话题名称 `headline`，摘要与区块说明 `subhead`，人数与今日精选 `caption1`，主录音操作 `headline`。颜色只用于突出焦点和区分类别：宣传卡片是首页主入口，作为内容卡片的例外使用 `GlassSurface`，边缘和阴影与右上角录音列表按钮一致；玻璃色调用不透明的 `surface`，不加渐变，也不另画高光或阴影。声波使用 `homeHeroWave`，两端不透明度为浅色 60%、深色 45%。话题卡片保持 `surface` 底色，「亲友点题」标签用 `warm` 文字配 `warm-surface` 底，「灵感话题」标签用 `selection-blue` 文字配 `selection-surface` 底，标签文字本身说明类别。两种标签仅在边缘叠加 Liquid Glass 风格高光，左上亮、右下弱，文字下方保持实色；开启「增强对比度」或「降低透明度」时去掉高光。推荐话题筛选默认选中「全部」，选中项用 `primary` 底配 `primary-foreground` 文字，未选中项用 `surface` 底配 `subtle-foreground` 文字。筛选标签只显示名称，不带括号数量。
- 发现、消息：顶层标题 `largeTitle`；副标题与描述 `subhead`；列表入口 `headline`。
- 我的：大标题下直接放横向个人资料卡，昵称用 `title3`，编辑提示用 `subhead`。联系人、礼遇、预约为一组，设置与仅开发环境可见的调试入口为另一组。列表标题和右侧说明用 `body`，分隔线从文字处开始；只有可进入的行显示箭头。
- 登录、注册身份、个人资料、兴趣、角色选择：页面标题 `title1`，表单标签 `subhead`，输入文字 `body`，主按钮 `headline`，错误与协议 `footnote`。登录页从上到下依次是品牌区（108pt 标志，下方间距 24pt）、表单卡片和协议，不按屏幕高度拉开间距。
- 手机号和验证码是 `fill` 底色、不带描边的填充式输入框：聚焦时不加边框，出错时显示 `destructive` 边框，开启「增强对比度」时加 `primary` 描边；占位文字和清除图标用 `muted-foreground`。`+86` 是静态前缀，不可点按；手机号支持系统自动填充，带国家码或分隔符的号码会还原成 11 位。“获取验证码”在输入框内四周各留 6pt；屏宽小于 360pt 或字体缩放达到 1.2 倍时，`+86` 和清除按钮移到手机号标签行，“获取验证码”移至输入框下方。
- 手机号、验证码的错误和“验证码已发送”显示在各自输入框下方；登录时验证码被服务端拒绝（400、401）也显示在验证码下方并回到该输入框，其他登录失败显示在按钮下方；iOS 上同时由读屏播报。重发等待按时钟计算。编辑手机号不会清空已填的验证码，也不会重置重发等待；只有改成另一个完整号码后，验证码输入框才锁定，并可立即为新号码获取验证码，改回原号码即恢复。登录请求进行中，手机号、验证码和“获取验证码”都不可操作，“登录”按钮的文字不变，前面显示活动指示器。短信验证码输入框在成功获取验证码前不可输入，占位文字提示“请先获取验证码”，这段文字不降低透明度。
- 协议紧跟在卡片下方。点击圆形勾选标记或「我已阅读并同意」切换勾选状态；标记随字号放大，未选为空心圆环，选中为 `primary` 实心对勾。《用户协议》和《隐私政策》是两个独立的 `selection-blue` 链接，点按不改变勾选状态。三个触控目标高度至少 44pt，空间不足时换行。通过 `EXPO_PUBLIC_USER_AGREEMENT_URL` 和 `EXPO_PUBLIC_PRIVACY_POLICY_URL` 分别配置正式 HTTPS 地址，未配置或打开失败时在协议下方提示。
- 新用户登录后直接进入个人资料页，再进入兴趣页（有多个角色时兴趣之后再选角色），完成后进入首页。注册身份页已移除，目前所有用户都进入银发族的标签页首页；晚辈和企业用户的首页（`/junior`、`/enterprise`）还留着，只剩标题和空状态占位，暂时没有入口，对应关系在 `src/utils/home-route.ts`。个人资料页底部按钮在新用户引导中显示“下一步”，从「我的」页顶部资料卡进入时显示“确定”，保存后回到「我的」。两种入口的按钮在昵称、性别、出生日期都有效之前不可用；昵称留空并离开输入框后，在输入框下方提示“请输入姓名或昵称”；保存期间按钮文字不变，前面显示活动指示器；兴趣页的“保存”和角色选择页的“确认并进入”相同。个人资料页不显示返回按钮，不预留顶部工具栏空间；兴趣页和角色选择页仍使用 `GlassBackToolbar`。
- 记录列表与录音：记录列表的自定义二级页标题为“历史”，使用 `headline`（17 / 22 / 600），与返回按钮并排左对齐。录音页按“笔记”组织：顶部导航左侧是返回，右侧的玻璃工具栏有 `ListMusic` 录音列表按钮（进入录音列表页）和 `Images` 图片按钮（进入图片页），与返回使用同一 `GlassSurface` 材质和 48pt 高度；还没有对应操作的按钮不放进工具栏。录音列表按钮右上角用数量角标显示当前会话的录音段数，包括还没同步的：文字 `caption1`（600），`destructive` 底配 `primary-foreground` 文字；没有录音时不显示，超过 99 段显示“99+”；数字变长或字号放大时按钮随之变宽，不遮挡相邻图标。内容区以话题名作笔记标题（`largeTitle`，长标题换行不截断），下方 6pt 是创建日期（`footnote`、`mutedForeground`）；页面上不列出录音，还没有录音时显示空状态，提示点按麦克风开始。点按“停止”后，页面中间立刻出现一个闪烁的小圆点（`RecordingSyncDot`，15pt，`foreground`，约 1.25 秒一个来回，一明一暗并略微缩放），录音保存到本机后开始同步。5 秒内同步完成，圆点换成这段录音的回显文字（`body`；短文字居中，长文字左对齐并随页面滚动）；同步失败（包括登录过期）或超过 5 秒还没同步完，圆点换成“继续”，之后同步完成也不再换成回显文字。两种文字都像打字机一样逐字打出（`RecordingEchoText`，每字 60 毫秒），还没打出的部分先隐藏占位，文字不会边打边移动；录满上限时等面板收起再开始。再次点按录音时三者都清除，放弃那次录音也不恢复；删除这段录音后也一并消失。回显目前是占位文字，还没有接入真实内容。计时器 `largeTitle`。
- 录音列表：从录音页右上角的录音列表按钮进入，展示当前会话的全部录音，段数与按钮上的角标一致。页面不显示话题名标题，也不显示“共 N 条”；没有录音时留空，不显示空状态。录音卡片最新的在上，标题按录音先后编号为“录音 1”“录音 2”，不重复话题名，也不显示服务端文件名；时间按“今天 / 昨天 / 12月4日”加时刻显示。卡片标题 `headline`，时间与时长 `footnote`，状态标签 `caption1`。卡片右上角是 `Ellipsis` 更多操作（`subtleForeground`，44pt），点按后在按钮处展开系统菜单（共享组件 `ActionMenu`：iOS 为 SwiftUI Menu，Android 为下拉菜单），菜单标题为录音名，包含“分享”和“删除”；同步中的录音不提供删除。选择“删除”后再确认一次（“删除 / 关闭”），确认后才删除。[Apple Pull-down buttons](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons)
- 图片：从录音页右上角的图片按钮进入，导航栏标题为“图片”，使用 `headline`（17 / 22 / 600），与返回按钮并排左对齐。展示当前录音会话的照片、视频和文件附件，直接显示添加入口或素材网格；网格上方只在有改动时说明“待上传 N 项 · 待删除 N 项”。添加操作 `headline`，格式提示 `footnote`，待处理说明及文件名 `caption1`。有待上传或待删除的改动时，底部显示 `DarkButton` 大号按钮，文字说明这次要做的事：只有待上传时是“上传”，只有待删除时是“删除”，两者都有时是“保存更改”；进行中显示活动指示器和“正在上传…”等状态文字。
- 弹窗：自定义弹窗标题 `headline`，消息正文 `body`，普通操作 `body`，主操作可用 `headline`。破坏性操作通过明确文案和语义色表达，不只依赖加粗。原生 Alert 保留系统排版。
- 调试页：继续使用相同字号体系；代码内容可使用等宽 `footnote` 或 `caption1`，不使用小于 12 的字号。

以上页面标题、对齐方式和 6pt 标题间距是 App 的一致性约定。原生导航栏优先采用系统标题布局，不把自定义左对齐规则强加给系统导航栏，也不把这些映射表述成 HIG 的固定模板。

### 缩放与布局

- 保持 `Text` / `TextInput` 默认的 `allowFontScaling`，不通过关闭缩放或限制最大字号来挤入布局。
- 文本使用与 token 对应的 iOS `dynamicTypeRamp`；`subhead` 对应 `subheadline`，强调版本沿用原层级。输入框保持原生的字体缩放行为。
- 支持较大的辅助功能字号，至少覆盖 200% 字体放大，并检查 iOS 最大辅助功能档位。`fontScale` 计算只是容器高度的估算，不替代对原生字形、行高和所有内容尺寸档位的验证。
- 文本按钮优先使用最小高度和垂直内边距；输入框为放大后的文字留出高度。固定图标尺寸不等同于文字字号。
- 单行输入框以 48pt 为最小高度，统一通过 `useInputHeight` 随系统字体缩放增高，预留上下各 12pt 内边距及上下各 1pt 边框。共享 `Input`、手机号、验证码、昵称、重命名和日期选择框遵循此约定；48pt 是本 App 的设计选择，并非 Apple 强制规定。输入区域不使用固定百分比高度限制文字增长。
- 卡片与描述随文字自然增高。主要内容优先换行，标题、数量和辅助标签可以重新排列；不要用缩小字体补救溢出。
- 大字体下将拥挤的横向内容改为纵向布局，按需减少网格列数；有信息含义的自定义图标也应相应放大，不能始终用固定小图标配大文字。
- 日期选择器的行高随字体缩放调整，并保持滚动布局参数一致。
- 缩略图文件名可单行省略，因为空间受限且完整名称已用于该素材的可访问标签；普通说明和话题摘要不强制截断。
- 评审时覆盖小屏设备、长标题、空状态、错误状态、键盘出现，以及系统较大字体。原生效果需要在 iOS / Android 分别验证，Web 预览不能代替真机验收。

### 使用示例

```tsx
import { Mic } from 'lucide-react-native';

import { DarkButton } from '@/components/ui/common/dark-button';
import { Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';

function RecordingSummary() {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <>
      <Mic size={20} color={palette.subtleForeground} strokeWidth={2} accessible={false} />
      <Text dynamicTypeRamp="headline" style={styles.title}>录音标题</Text>
      <Text dynamicTypeRamp="subheadline" style={styles.summary}>话题摘要与次要描述</Text>
      <DarkButton size="large" label="确认" />
    </>
  );
}

const useStyles = createStyles(palette => ({
  title: { ...Typography.headline, color: palette.foreground },
  summary: { ...Typography.subhead, color: palette.mutedForeground },
}));
```

## 交互尺寸与输入

- 常规交互目标按至少 44 × 44pt 设计，包括返回、添加、清除、关闭、更多操作和素材删除。这里指可交互区域，图标本身可以更小。Apple 当前无障碍表列出默认 44 × 44pt、最小 28 × 28pt；28pt 不作为本 App 常用操作的设计目标。[Apple Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- 小图标优先通过容器留出触控空间。使用 `hitSlop` 时核对父容器裁剪和相邻目标，避免扩展后触控区域重叠；不能只看图标或样式数值判断可点击面积。
- 单行输入默认最小 48pt，并允许增高；多行文本使用可增长或可滚动的文本区域。48pt、12pt 内边距、1pt 边框属于本 App 约定，不能要求所有系统控件套用相同尺寸。
- 输入框保留可见标签和明确的占位提示，输入后仍能辨认字段用途；错误说明靠近对应字段。手机号、验证码等选择匹配的键盘和自动填充类型。遵循系统光标、选区、编辑菜单和焦点行为。[Apple Text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields)
- 按钮提供按下、禁用和加载反馈，图标按钮使用能说明动作的可访问名称。`DarkButton` 的 `loading` 在按钮内显示活动指示器并暂停点按。透明度定义在 `src/constants/interaction.ts`：按下，以及进行中（显示活动指示器或倒计时）使用 `DIMMED_OPACITY`（0.65），文字保持可读；不可用使用 `DISABLED_OPACITY`（0.45），比按下态更淡，两种状态不会看成一样，此时 `DarkButton` 的文字约为 3:1。列表行、选项和输入框内的操作可以改用 `fill` 背景作为按下态。不可逆删除需要可理解的确认，能够恢复时可提供撤销；普通成功反馈不滥用中断式 Alert。[Apple Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)、[Apple Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)

## 导航与安全区域

- TabBar 用于首页、发现、消息、我的等顶层分区；录音和添加素材属于操作，不作为替代导航的 Tab。保留各分区的导航状态，并提供清晰的返回路径。[Apple Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- 背景可以延伸到屏幕边缘；正文和关键操作遵守动态安全区域。悬浮操作区、TabBar 和键盘不得遮住最后一项内容或当前输入框。通过实际 inset、容器布局和键盘状态预留空间，不用固定设备尺寸推算所有机型。[Apple Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- 优先采用平台标准导航、弹层和交互手势。自定义实现需要支持系统返回、键盘焦点和屏幕阅读顺序；大字体或小屏下允许滚动和重新布局。
- 二级页的返回统一使用 `GlassBackToolbar`（`ChevronLeft` 图标），位置和外观在所有页面一致；不在页面里另画返回按钮，也不使用 `ArrowLeft`。工具栏里只放已经可用的操作。[Apple Toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)

### 弹层与模态框

- 业务弹层统一收口为两套共享组件，底层基于 gluestack UI 并自带半透明变暗遮罩（`opacity: 0.45` / `ModalBackdrop`），点击面板外的区域不会穿透触发底层页面操作。原生提示框和操作表保留系统外观。
- **底部弹层（`BottomSheet`）**：联系人、权益、地址、伙伴详情、试穿库、生日选择器和录音面板统一使用共享 `BottomSheet`，由 gluestack `BottomSheet`（`@gorhom/bottom-sheet`）处理布局、变暗遮罩和滑动动画。面板采用 `surface` 实色表面、32pt 顶部圆角、最宽 540pt、最大高度为可用高度的 92%；标题使用 `headline` 并居中。默认在左上角显示 Apple Glass 圆形 `GlassCloseButton`（×，读屏标签“关闭”），右侧可按需放玻璃操作按钮（如生日选择器的“确定”）。可关闭弹层按住标题栏向下拖可以关闭；有未保存内容时先回弹并确认，保留输入。
- **录音面板**：同样基于共享 `BottomSheet`，但配置为模态保护（`dismissOnBackdropPress={false}`、`allowPanDownToClose={false}`，`onRequestClose` 拦截关闭并弹出“放弃录音 / 继续录音”确认，确认期间录音不中断）。面板高度为屏幕的 2/3：计时和波形作为一组，在关闭按钮与底部按钮之间垂直居中，两者间距 20pt；波形区域高 96pt，录音时最高的波形条接近占满，不加背景，波形横向铺满（左右内边距 24pt）；“停止”固定在底部，点按后保存录音。获得麦克风权限后立即显示面板，录音器准备好之前关闭按钮和“停止”都不可用。单段录音最长 10 分钟：计时器后面用 `title3`、`mutedForeground` 显示上限（“03:12 / 10:00”）；最后一分钟计时器变为 `destructive`，不额外显示或播报倒计时。录满并自动保存成功后，面板不收起，只显示“已录满 10 分钟”（`title2`），底部是主按钮“继续”（在同一会话录制下一段）和文字按钮“完成”；此时关闭按钮直接收起面板，不再确认。[Apple Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)
- **居中模态与媒体预览（`AppModal`）**：附件视频预览等居中弹层统一使用共享 `AppModal`（基于 gluestack `Modal` + `ModalBackdrop`），支持卡片（`card`）和媒体（`media`）两种形态、安全区自适应最大宽高，并在右上角使用 Apple Glass 圆形 `GlassCloseButton`。[Apple Modality](https://developer.apple.com/design/human-interface-guidelines/modality)
- 使用平台的滑入/淡入与退出过渡。启用「减少动态效果」时关闭位移动画。弹层和模态框遵守安全区域，内容在小屏和大字体下可以滚动。
- 添加联系人和绑定兑换码使用共享表单布局。输入区按需滚动，主按钮固定在底部。支持点击面板外关闭和键盘避让。已经填了内容时，点击关闭图标或面板外区域、下拉和系统返回都先用操作表确认（“放弃 / 继续编辑”），提交成功后直接关闭；更换地址弹层相同。
- 联系人详情等查看类弹层用「关闭」。录音面板保持打开，直到用户停止并保存，或取消并确认放弃；录满上限后等用户选择续录或完成。顶部横条只用于可以调整高度的面板。

## 颜色角色与外观

App 跟随系统的浅色和深色外观，并在系统开启「增强对比度」时换用对比更强的一套色值，共四套。下表的色值是本 App 的设计选择，不是 Apple 系统语义色的固定定义；深色和增强对比度的色值是 2026-12-14 新增的初稿，尚未经过设计确认。浅色下用户确认的浅灰画布保持为视觉基线。颜色是否可用仍取决于实际背景、透明度和文字尺寸。

四套色值定义在 `src/constants/colors.ts`，键名为角色名的驼峰形式，例如 `muted-foreground` 对应 `mutedForeground`。表中合并的角色在代码里只保留一个键：`card / surface` 对应 `surface`，`muted / secondary` 对应 `muted`，`selection-blue` 对应 `selection`；占位提示色为 `placeholder`。新增颜色先在本表登记角色，再在四套色值里都给出取值。

组件不直接引用色值表，而是通过 `src/hooks/use-theme.tsx` 读取当前外观：

- `createStyles(palette => ({ … }))` 代替 `StyleSheet.create`，返回一个 Hook；每个用到样式的组件里调用 `const styles = useStyles()`。每种外观只生成一次样式表。
- JSX 属性里的颜色（图标、活动指示器、占位文字）用 `const palette = usePalette()`。
- 插画和状态指示的颜色用 `useFeatureColors()`，或 `createStyles((palette, featureColors) => …)` 的第二个参数。
- 需要知道当前外观本身时用 `useTheme()`，它返回 `scheme`、`highContrast`、`palette` 和 `featureColors`。
- 根布局里的 `AppThemeProvider` 负责跟随系统外观和「增强对比度」；导航主题、状态栏和原生根视图底色在同一处随外观切换。

| 角色 | 浅色 | 深色 | 浅色 · 增强对比度 | 深色 · 增强对比度 | 用途 |
| --- | --- | --- | --- | --- | --- |
| foreground | `#0A0A0A` | `#FAFAFA` | `#000000` | `#FFFFFF` | 标题、主要文字及表面上的主要图标 |
| subtle-foreground | `#404040` | `#D4D4D4` | `#2B2B2B` | `#E5E5E5` | 次要图标、筛选标签，以及需要比次要文字更醒目的说明 |
| muted-foreground | `#616161` | `#A8A8A8` | `#474747` | `#C7C7C7` | 表面和画布上的次要文字和提示；`fill` 底色上的占位文字也用它（浅色约 5.1:1，深色约 4.8:1） |
| placeholder | `#6B6B6B` | `#A8A8A8` | `#4D4D4D` | `#C2C2C2` | 白色或 `surface` 上的占位提示；浅色下在 `fill` 上只有约 4.4:1，不用于 `fill` 底色 |
| disabled-foreground | `#8E8E93` | `#6E6E73` | `#6E6E73` | `#98989D` | 不可用的图标；与 `surface` 约 3.3:1，不承载需要阅读的文字 |
| primary | `#171717` | `#FAFAFA` | `#000000` | `#FFFFFF` | 主要操作表面、选中的胶囊；深色外观下反转为浅色表面 |
| primary-foreground | `#FAFAFA` | `#171717` | `#FFFFFF` | `#000000` | `primary` 表面上的文字和图标，只和 `primary` 成对使用 |
| card / surface | `#FFFFFF` | `#1C1C1E` | 同浅色 | 同深色 | 内容卡片与控件表面 |
| screen | `#F2F2F7` | `#000000` | 同浅色 | 同深色 | 页面、安全区域和导航容器的统一底色 |
| muted / secondary | `#F5F5F5` | `#2C2C2E` | 同浅色 | 同深色 | 低强调度辅助表面，如信息标签和次要按钮 |
| fill | `#E9E9EE` | `#3A3A3C` | 同浅色 | 同深色 | 比 muted 深一级的填充：标签、图标底、图片占位、列表按下态和登录页输入框底色 |
| border | `#E5E5E5` | `#38383A` | `#A3A3A8` | `#6C6C70` | 分隔线、卡片描边 |
| control-border | `#8E8E93` | `#8E8E93` | `#5C5C61` | `#AEAEB2` | 输入框、单选框等控件边框；与 `surface` 至少 3:1，满足非文字对比度 |
| destructive | `#B42318` | `#FF6B63` | `#8F1C13` | `#FF9B94` | 错误及破坏性反馈，以及数量角标的底色；与 `surface` 浅色约 6.6:1，深色约 6.1:1，`primary-foreground` 在其上浅色约 6.3:1，深色约 6.4:1 |
| destructive-surface | `#FEF3F2` | `#3A1614` | 同浅色 | 同深色 | 错误状态的表面；`destructive` 在其上浅色约 6:1，深色约 5.8:1 |
| destructive-border | `#FECDCA` | `#7A271A` | `#F2998F` | `#B3382A` | 错误状态表面的描边 |
| warning | `#9A5B00` | `#FFB84D` | `#6E4000` | `#FFD280` | 等待、暂停等需留意的提示文字；与 `surface` 浅色约 5.4:1，深色约 9.9:1 |
| warning-surface | `#FFF4DF` | `#3B2808` | 同浅色 | 同深色 | 等待与暂停状态标签的底；`warning` 在其上浅色约 5.0:1，深色约 8.2:1 |
| success | `#18794E` | `#3DD68C` | `#0F5C3A` | `#6EE7A8` | 成功提示文字、状态点与「说两句」标签文字；与 `surface` 浅色约 5.4:1，深色约 9:1 |
| success-surface | `#E6F7EE` | `#0E3323` | 同浅色 | 同深色 | 「说两句」等翠绿标签的底；`success` 在其上浅色约 4.9:1，深色约 7.4:1 |
| selection-blue | `#005CB8` | `#66B2FF` | `#00478F` | `#99CCFF` | 选中状态和需要蓝色的可读文字 |
| selection-surface | `#E6F1FF` | `#0E2A47` | 同浅色 | 同深色 | 「灵感话题」和录音卡片「同步中」标签的底色；`selection-blue` 在其上浅色约 5.7:1，深色约 6.5:1 |
| warm | `#6B4700` | `#FFD978` | `#4D3300` | `#FFE7AD` | 「亲友点题」等蜜黄分类标签的文字；与 `surface` 浅色约 8.3:1，深色约 12.5:1 |
| warm-surface | `#FFE9A8` | `#3D2F0A` | 同浅色 | 同深色 | 蜜黄分类标签的底；`warm` 在其上浅色约 6.9:1，深色约 9.6:1 |
| accent | `#0088FF` | `#1A94FF` | `#0066CC` | `#4DA6FF` | TabBar 选中色、图标、波形等装饰；浅色下与白色约 3.5:1，不用于普通文字 |
| accent-muted | `accent` 32% | `accent` 45% | `accent` 45% | `accent` 45% | 未激活的波形条 |
| accent-subtle | `accent` 9% | `accent` 16% | `accent` 9% | `accent` 16% | 强调图标的底 |
| media-foreground | `#FAFAFA` | `#FAFAFA` | `#FFFFFF` | `#FFFFFF` | 照片、视频和深色遮罩上的文字与图标；不随外观变化 |
| pressed-overlay | 深色 10% | 白色 16% | 同浅色 | 同深色 | 玻璃工具栏内图标按钮的按下态 |
| shadow | `#171717` | `#000000` | 同浅色 | 同深色 | 阴影基色，配合透明度使用 |

`primary` 与 `primary-foreground` 在深色外观下互换明暗：浅色里的黑底白字按钮在深色里是白底黑字。`DarkButton`、`ContentSurface` 和 `GlassSurface` 的 `tone="dark"` 指的是“用 `primary` 的醒目表面”，不是固定的黑色。放在照片或深色遮罩上的文字不用 `primary-foreground`，用 `media-foreground`。

只属于某个插画或状态指示的颜色放在同一文件的 `FeatureColors` 中（代码里通过 `useFeatureColors()` 读取），不用于通用界面：首页宣传卡片声波 `homeHeroWave`（浅色 `#0066FF`，深色和两套增强对比度外观沿用各自的 `accent`）、录音历史「亲友点题」小声波 `familyWave`（浅色 `#E5A50A`，其余外观沿用各自的 `warm`）、评分星 `ratingStar`、「AI 选伙伴」图标 `aiSparkle`、伙伴可约状态点 `availability`、发现页换装插画 `tryOnArtwork`。`aiSparkle` 和 `tryOnArtwork` 有深色取值，`ratingStar` 和 `availability` 不随外观变化。新增此类颜色同样先在这里登记。

「我的」分组图标统一使用 `accent` 线条和 `accentSubtle` 底色。图标默认 22pt，居中放在 40 × 40pt、圆角 12pt 的底板上；右侧箭头使用 `mutedForeground`。

带透明度的材质参数（玻璃色调与描边高光）和照片上的深色遮罩属于材质，可以写在对应组件里，不登记为角色。材质在两种外观下取值不同时，用 `createStyles` 的第三个参数 `dark` 分别给出，例如分类标签 `PillLabel` 的边缘高光、换装页画面上的半透明标签。

`src/global.css` 是 gluestack 表单控件使用的 CSS 色板，浅色和深色两组值与上表对应：`--input` 对应 `control-border`，`--accent` 对应 `fill`，`--background` 对应 `surface`。修改色值时同步修改该文件。其中 `--accent` 是按下和悬停用的中性灰，与蓝色的 `accent` 角色同名不同义；`--background` 是控件表面，不是页面画布。CSS 色板没有增强对比度的取值。原生 TabBar 优先让系统处理颜色适配；黑白主操作、蓝色选中状态属于本 App 配色选择，Apple 并不要求全部主要操作使用蓝色。

页面底色统一使用 `screen` 角色，不叠加装饰圆形或光影背景。`GlassScreen`、独立页面和导航容器使用相同底色。`app.json` 的 `userInterfaceStyle` 为 `automatic`；原生根视图底色在运行时随外观设置，启动背景在 `app.json` 中分别给出浅色和深色值。

### 对比度与深色适配

- 对自定义文字采用保守的项目验收标准：普通文字至少 4.5:1；确认属于大号文字时才采用至少 3:1（WCAG 定义为至少 18pt，或至少 14pt 的粗体）。`Semibold` 不自动视为满足粗体例外，不能因文字“次要”或是占位提示就任意降低对比度。增强对比度的两套色值里，文字角色与 `surface` 至少 7:1。[WCAG 对比度说明](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- 对比度按最终合成背景计算。`#737373` 对白色约为 4.74:1，对 `#F2F2F7` 约为 4.25:1，不能在所有表面通用；`#A3A3A3` 对白色约为 2.52:1，不适合承载普通可读提示。以上是按不透明 sRGB 色值计算的静态结果，玻璃、照片和透明表面需另行测量。
- 优先采用系统语义色；自定义颜色都有浅色、深色及增强对比度取值，图标、选中状态和错误同时提供形状或文案线索。[Apple Color](https://developer.apple.com/design/human-interface-guidelines/color)
- 深色外观下，画布是纯黑，卡片和弹层用更亮的 `surface` 表示层级，不靠阴影；阴影和遮罩在黑色画布上基本不可见。玻璃控件随外观切换明暗，`tone="dark"` 的玻璃与当前外观相反。状态栏文字随外观自动切换。[Apple Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)
- 新写的页面不要假定背景是浅色：不写固定的白色或黑色，不用 `primary-foreground` 当“白色”。提交前在浅色和深色下各看一遍。

## 材质与无障碍反馈

- Liquid Glass 用于浮在内容上方的重要功能层，如系统导航和悬浮录音控制；内容卡片、表单、列表和空状态使用实色表面或适合内容层的标准材质。内容可点击，不代表整张内容卡片都应该使用 Liquid Glass。[Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
- 原生支持时优先采用系统材质；自定义功能层玻璃可复用 `GlassSurface`，但不嵌套堆叠或为所有组件统一加玻璃、描边和阴影。工具页使用 `regular`；不为空白画布添加 `clear` 玻璃装饰。
- 遵守“降低透明度”和“增强对比度”，不支持材质的平台提供可读的实色回退。尊重“减少动态效果”，避免必须依赖大幅位移、视差或反复闪动才能理解状态；录音页等待同步的小圆点和回显文字的逐字显示是例外，开启后照常播放。[Apple Motion](https://developer.apple.com/design/human-interface-guidelines/motion)
- VoiceOver 能读出名称、角色、当前状态和必要提示；装饰隐藏，组合控件避免重复朗读。录音计时和波形不连续打断朗读，开始、暂停、保存和错误通过可感知反馈传达；音频或颜色不作为唯一信息通道。[Apple Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)

## 当前实现差距与验收

以下是本次文档核对发现的实现状态，后续修改代码时逐项验证，不能因规范已更新而标记完成：

| 项目 | 当前状态 | 验收要求 |
| --- | --- | --- |
| 字体与输入框 | 使用共享字体和动态输入框高度；大字体下验证码按钮、话题、日期列和素材网格重新布局 | 检查默认、200% 和最大辅助功能字号，覆盖中文、数字、长文本和键盘 |
| 内容层材质 | 内容卡片和表单使用 `ContentSurface` / `ContentPressable`，玻璃保留在导航及悬浮录音控制 | 核对 iOS 原生材质、层次与滚动遮挡 |
| 外观与增强对比度 | 页面跟随系统浅色和深色；增强对比度时换用对比更强的色值，自定义玻璃回退为实色；降低透明度时玻璃同样回退为实色 | 在 iOS 和 Android 上验证系统设置变化、原生控件和 TabBar 的外观 |
| 文字对比度 | 次要文字、占位符、错误色和选中色已加深；素材文件名增加深色遮罩 | 核验实际合成背景、按下和禁用状态，以及照片上的文字 |
| 交互区域 | 返回、验证码操作、协议入口和共享按钮的常规目标至少 44pt；素材删除按钮外层为 44 × 44pt；所有可点控件都声明了读屏角色并有按下态 | 在真机核对最终命中区域、相邻目标及父容器裁剪 |
| 深色外观与颜色变体 | 每个角色都有浅色、深色和两套增强对比度色值，全部页面通过 `createStyles` / `usePalette` 跟随系统外观。深色和增强对比度色值是初稿；只在 Web 预览里看过深色，增强对比度没有实际看过 | 设计确认深色与增强对比度色值；在 iOS 和 Android 真机逐页检查两种外观、原生玻璃、照片上的文字和启动过程；`app.json` 的改动要重启开发服务器（正式包要重新构建）才生效 |
| 录音卡片的更多操作 | 点按后在按钮处展开系统菜单（分享、删除），删除再确认一次。菜单使用 `@expo/ui`，Expo Go 已包含它的原生模块；Web 没有原生菜单，退回为提示框 | 在 iOS 和 Android 上验证菜单能展开、位置和读屏名称正确；自建的开发包需要包含 `@expo/ui` |
| 登录与引导 | 进入 App 必须先登录（2026-12-14 确认保留：后端的话题和商品接口都要求登录）；新用户依次填写个人资料和兴趣，注册身份页已移除 | Apple 建议尽量推迟登录；要做到先浏览后登录，需要后端开放话题列表的匿名访问。App 目前读不到服务端已保存的性别、出生日期和兴趣，重新登录后这两页显示为空 |
| 弹层与无障碍 | 编辑弹窗避让键盘并允许滚动；录音与日期弹层使用安全区域，响应减少动态效果；已补充部分角色和名称 | 逐页验证 VoiceOver、粗体文本、最大字号、键盘和安全区域；尚未完成原生验收 |
| 样式写法 | `src/` 业务代码使用 `createStyles` + `Typography` + 颜色角色；ESLint 禁止业务代码中出现 `className`、十六进制颜色字面量（`src/constants/colors.ts` 除外）和允许列表以外的 gluestack 组件。迁移时相近色值已归并到颜色角色，存在细微色差 | 在真机逐页对比迁移前后的布局、按钮的按下与禁用状态，以及归并后的文字和边框颜色 |

验收同时覆盖小屏、长内容、加载、错误、禁用、空状态，以及悬浮控件遮挡。iOS 原生视觉和操作检查、Web 检查、静态代码检查分别记录；lint / typecheck 通过也不能替代设计验收。

## 组件与维护

- `src/components/` 下，`ui/gluestack/` 存放 gluestack UI 封装，`ui/common/` 存放语义包装与特殊材质/平台共享组件。业务组件按功能放在 `home/`、`benefits/`、`contacts/`、`recorder/`、`onboarding/` 等目录；导航和启动页组件分别放在 `navigation/`、`splash/`。路由仍放在 `src/app/`。
- 组件分层遵循两步原则：
  1. **优先使用 gluestack UI**：标准按钮使用 `Button`（`src/components/ui/gluestack/button`），单行输入框使用 `Input`（`filled` / `outline` / `surface` / `screen`），多行文本输入使用 `Textarea`，复选框使用 `Checkbox`，单选组使用 `Radio` / `RadioGroup`，加载指示器使用 `Spinner`，头像使用 `Avatar`，外链/协议链接使用 `Link`，分隔线使用 `Divider`，底部弹层和居中模态分别通过 `BottomSheet`、`AppModal` 复用 gluestack 的 `BottomSheet`、`Modal`。需要接入新的 gluestack 控件时，先更新本文和 `eslint.config.js` 的允许列表。
  2. **特殊样式与能力再自定义**：当 gluestack UI 不满足特殊视觉材质、平台原生交互或局部排版时（如 Liquid Glass 的 `GlassSurface`/`GlassPressable`/`GlassBackToolbar`、实色卡片 `ContentSurface`/`ContentPressable`、带边缘高光的分类标签 `PillLabel`、原生 `ActionMenu`、输入框内嵌操作按钮、日期滚动选择器及自定义插画），使用 `ui/common/` 或页面 `createStyles` 定制。
- `primary` 填充的主按钮（浅色下黑底、深色下白底）统一使用基于 gluestack `Button` 封装的 `DarkButton`，不在页面中重写；表单、对话框、底部弹层、卡片主操作和引导页底部的主操作用 `size="large"`（`minHeight: 52`、`headline`），图标通过 `leadingIcon` / `trailingIcon` 传入（基准尺寸 `large: 21` / `regular: 18`，并随系统 `fontScale` 在 1x–2x 范围内缩放）。次要操作、筛选胶囊、重试/文字按钮统一使用 gluestack `Button`（`action="secondary" | "muted" | "surface"` 或 `variant="outline" | "link"`），外链使用 gluestack `Link`。`Button` / `DarkButton` 及各类筛选标签、胶囊选项统一使用全胶囊圆角（`borderRadius: 9999`）；仅输入框内嵌按钮（如「获取验证码」与 16pt 输入框同心的 10pt 圆角）以及表单/网格多行选择块（如性别 12pt、日期与时段 14pt）按容器圆角匹配。输入框内的轻量图标按钮可用 `Pressable` 实现，同样提供按下态。
- 页面不得通过修改业务数据、隐藏错误说明或关闭无障碍缩放来适配字号。
- 新增文字先选语义层级。需要新层级时先更新 `src/constants/typography.ts` 和本文，再调整调用方。
- 修改页面后运行 `npx expo lint`、`npx tsc --noEmit`。布局变化还应查看渲染结果，明确区分 Web 检查与原生检查。

### 样式写法

- `src/` 中的页面与业务组件的样式统一写成样式表：用到颜色的样式表用 `createStyles`（见「颜色角色与外观」），不含颜色的可以直接用 `StyleSheet.create`。字体引用 `Typography`，颜色只通过 `palette` 和 `featureColors` 取角色色值。新代码不使用 `className`，也不写 `text-[#616161]`、`rounded-[22px]` 这类 Tailwind 任意值。
- 固定样式写进 StyleSheet，`style` 属性中不写固定的行内对象。Reanimated 动画样式、安全区域 inset、按屏幕宽度或字号计算的尺寸等运行时数值，以数组形式与 StyleSheet 样式组合；只有运行时数值时可以直接传对象，例如 `style={{ width }}`。按下、选中、错误等固定状态拆成独立样式键。`screenOptions`、`labelStyle` 等导航和原生组件的配置对象不受此限制，其中的颜色同样来自 `usePalette()`。
- `src/components/ui/gluestack/` 的 gluestack 组件内部使用 `@gluestack-ui/core` 与 NativeWind `tva`，并接入 `useTheme()` / `Typography` 以同时满足四套外观色板（含增强对比度）与 iOS 字体层级；业务代码通过组件属性（`action` / `variant` / `size` 等）复用默认样式，只在需要特殊样式时通过 `style` 覆盖。NativeWind 仍是这些组件的依赖，不能移除。在这些组件里用到新的 Tailwind 类名后要重启开发服务器，运行中的服务器不会重新生成样式。阅读这些组件时注意：`metro.config.js` 设置了 `inlineRem: 16`，`min-h-12` 在原生端为 48；`text-[17px]` 在原生端是数值 17，不做 pt 与 px 的换算。
- 定制 gluestack 表单控件时，只覆盖与默认值不同的属性；边框、背景和透明度交给组件的聚焦、错误和禁用变体。组件的 `px-*`、`py-*` 会编译为 `paddingInline`、`paddingBlock`，覆盖内边距时使用同名属性，`paddingHorizontal`、`paddingVertical` 不会生效。图标统一使用 `lucide-react-native`（根部通过 `LucideProvider` 统一默认 `strokeWidth={2}`；选中/实心状态按语义结合 `fill`、颜色角色或形状切换表达，iOS 原生 TabBar 与系统菜单仍使用 SF Symbols）。
- `npx expo lint` 会拦截 `src/` 业务代码中的 `className`、十六进制颜色，以及允许列表以外的 gluestack 组件。`src/components/ui/gluestack/` 仍执行通用 lint 检查。需要新颜色时先在上方颜色表增加角色，再在 `src/constants/colors.ts` 的四套色值里都加上。

## 官方参考

- [Apple Typography：字体层级与动态文字](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Apple Accessibility：交互目标、对比度与辅助功能](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Apple Color：语义色与外观适配](https://developer.apple.com/design/human-interface-guidelines/color)
- [Apple Materials：内容层与 Liquid Glass 功能层](https://developer.apple.com/design/human-interface-guidelines/materials)
- [Apple Text fields：输入与字段标签](https://developer.apple.com/design/human-interface-guidelines/text-fields)
- [Apple Buttons：操作反馈](https://developer.apple.com/design/human-interface-guidelines/buttons)
- [Apple Layout：布局与安全区域](https://developer.apple.com/design/human-interface-guidelines/layout)
- [Apple Tab bars：顶层导航](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- [Apple Alerts：中断式提示与重要确认](https://developer.apple.com/design/human-interface-guidelines/alerts)
- [Apple Sheets：弹层的关闭、取消与下拉](https://developer.apple.com/design/human-interface-guidelines/sheets)
- [Apple Modality：关闭模态视图前的确认](https://developer.apple.com/design/human-interface-guidelines/modality)
- [Apple Action sheets：对用户发起的操作进行确认](https://developer.apple.com/design/human-interface-guidelines/action-sheets)
- [Apple Pull-down buttons：在按钮处展开的菜单](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons)
- [Apple Toolbars：标题、返回与关闭按钮](https://developer.apple.com/design/human-interface-guidelines/toolbars)
- [Apple Launching：启动与启动页](https://developer.apple.com/design/human-interface-guidelines/launching)
- [Apple Dark Mode：外观适配](https://developer.apple.com/design/human-interface-guidelines/dark-mode)
- [Apple Motion：动画与可替代反馈](https://developer.apple.com/design/human-interface-guidelines/motion)
- [WCAG 2.2 对比度说明：项目采用的文字对比度基线](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- [React Native Text：字体缩放与 dynamicTypeRamp](https://reactnative.dev/docs/text)
- [React Native TextInput：输入文字缩放](https://reactnative.dev/docs/textinput)
- [NativeWind v5 单位说明](https://www.nativewind.dev/v5/core-concepts/units)
- [gluestack UI v5 安装与样式引擎](https://v5.gluestack.io/ui/docs/home/getting-started/installation)
