export type FamilyPrompt = {
  id: string;
  kind: 'family';
  title: string;
  prompt: string;
  author: string;
  image: string;
  imageDescription: string;
};

const resized = (url: string) => `${url}?x-oss-process=image/resize,w_1080/quality,q_80`;

export const familyPrompts: readonly FamilyPrompt[] = [
  {
    id: 'summer-album',
    kind: 'family',
    title: '老相册里的夏日回忆',
    prompt: '“爸，想听您讲讲这件花衬衫的来历呀。”',
    author: '女儿小美',
    image: resized('https://magic2025.oss-rg-china-mainland.aliyuncs.com/meike/user/1/1.jpeg'),
    imageDescription: '一位穿花衬衫的男子的黑白照片',
  },
  {
    id: 'old-bicycle',
    kind: 'family',
    title: '当年骑车上班的日子',
    prompt: '“爸，您第一辆永久牌自行车是怎么买到的？”',
    author: '儿子建华',
    image: resized('https://magic2025.oss-rg-china-mainland.aliyuncs.com/meike/user/1/2.jpg'),
    imageDescription: '一辆停在老胡同里的自行车',
  },
];
