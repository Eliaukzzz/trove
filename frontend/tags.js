const catalogTags = (() => {
  // The English name also serves as the language-independent filter key.
  const concepts = [
    ['3D', '3D', '3D作品'],
    ['2D', '2D', '2D作品'],
    ['Adventure', '冒险', 'ADV', 'アドベンチャー'],
    ['RPG', '角色扮演', 'Role-playing', 'Role Playing', 'ロールプレイング', '角色扮演游戏'],
    ['Simulation', '模拟', 'SLG', 'Simulation Game', 'シミュレーション', '模拟经营'],
    ['Action', '动作', 'ACT', 'アクション'],
    ['Visual Novel', '视觉小说', 'ビジュアルノベル', '视觉小说游戏'],
    ['Fantasy', '奇幻', 'ファンタジー', '幻想'],
    ['Comedy', '喜剧', 'コメディ', '搞笑'],
    ['Romance', '恋爱', '恋愛'],
    ['Pure Love', '纯爱', '純愛', 'ラブラブ/あまあま'],
    ['Story Rich', '剧情丰富', '丰富剧情'],
    ['Choices Matter', '选择决定走向', '选择取向'],
    ['Multiple Endings', '多结局', '多个结局', 'マルチエンディング'],
    ['Bad Ending(s)', '坏结局', 'Bad Ending', 'バッドエンド'],
    ['Linear Plot', '线性剧情'],
    ['Harem Ending', '后宫结局'],
    ['Harem', '后宫', 'ハーレム'],
    ['Singleplayer', '单人', 'Single Player', 'シングルプレイ'],
    ['Indie', '独立游戏', 'インディー'],
    ['Doujin', '同人', '同人作品'],
    ['Anime', '动漫', 'アニメ', '动画风格'],
    ['Pixel Art', '像素画', '像素', 'ドット', 'ドット絵'],
    ['RPG Maker', 'RPG 制作大师', 'ツクール', 'RPGツクール'],
    ['Otome', '乙女向', '乙女ゲーム'],
    ['Nukige', '拔作', '抜きゲー', '抜きゲ'],
    ['AI Translation', 'AI 翻译', 'AI翻訳', '机器翻译', '機械翻訳'],
    ['Chinese Translation', '汉化', '漢化', '中国語翻訳', '中文化'],
    ['Japanese, English & Chinese', '日英中三语', 'JP-EN-CH'],
    ['English', '英语', '英文', '英語'],
    ['Chinese', '中文', '中国語'],
    ['Japanese', '日语', '日文', '日本語'],
    ['Uncensored', '无修正', '无码', '無修正'],
    ['Male Protagonist', '男主角', '男主人公', '男性主角'],
    ['Female Protagonist', '女主角', '女主人公', '女性主角'],
    ['Female Perspective', '女性视角', '女性視点', '女主视角'],
    ['Male Perspective', '男性视角', '男性視点', '男主视角'],
    ['Nameable Protagonist', '可改名主角'],
    ['Protagonist with Voice Acting', '主角有配音'],
    ['Adult Protagonist', '成年主角'],
    ['Student Protagonist', '学生主角'],
    ['Student Heroine', '学生女主角', '女学生'],
    ['Adult Heroine', '成年女主角'],
    ['Fighting Heroine', '战斗女主角'],
    ['Genius Heroine', '天才女主角'],
    ['Mahou Shoujo Heroine', '魔法少女女主角'],
    ['Mahou Shoujo Protagonist', '魔法少女主角'],
    ['Magical Girl', '魔法少女', 'Mahou Shoujo'],
    ['Transformation', '变身', '変身', 'Transformation Sequence(s)'],
    ['Transforming Heroine', '变身女主角', '変身ヒロイン'],
    ['Monster Girl', '魔物娘', 'モンスター娘'],
    ['Miko', '巫女'],
    ['Nun', '修女', 'シスター'],
    ['Princess', '公主', 'お姫様', 'Princess Heroine'],
    ['Magic', '魔法'],
    ['Combat', '战斗', '戦闘'],
    ['Medieval', '中世纪', '中世'],
    ['Alternate World', '架空世界'],
    ['Isekai', '异世界', '異世界'],
    ['Cute', '可爱', 'かわいい'],
    ['Revenge', '复仇', '復讐'],
    ['School', '校园', '学园', '学校/学園', '学園'],
    ['Uniform', '制服', 'ユニフォーム'],
    ['Tentacles', '触手'],
    ['Ahegao', '高潮脸', 'アヘ顔', '阿黑颜'],
    ['Corruption', '堕落', '恶堕', '悪堕ち', 'Sexual Corruption', 'Falling to Evil (sexual)'],
    ['Monster Sex', '异种性爱', '異種えっち', '异种'],
    ['Monster Rape', '异种强奸', '异种奸'],
    ['Tentacle Rape', '触手强奸'],
    ['Clothed Sex', '着衣性爱', '着衣'],
    ['High Sexual Content', '大量成人内容'],
    ['Early Sexual Content', '成人内容较早出现'],
    ['Sexual Content', '成人内容'],
    ['Pregnancy', '怀孕', '妊娠', '孕妇', 'ぼて腹/妊婦'],
    ['Impregnation', '受孕', '孕ませ', '妊娠/孕ませ'],
    ['Pregnant Sex', '孕期性爱'],
    ['Birth', '分娩', '出産', '生产'],
    ['Eggs', '产卵', '産卵'],
    ['Lactation', '泌乳', '母乳', 'Lactation During Sex'],
    ['Milking', '挤奶', '搾乳'],
    ['Mind Control', '精神控制', '精神支配', '洗脑', '洗脳', 'Mindcontrol'],
    ['Erotic Mind Control', '性暗示控制'],
    ['Hypnosis', '催眠', '催眠术', 'トランス/暗示'],
    ['Mind Break', '失神', 'Mindbreak', '精神崩溃'],
    ['Modification', '人体改造', '身体改造', 'Body Modification'],
    ['Netorare', 'NTR', '寝取られ', '被寝取'],
    ['Netori', '寝取', '寝取り'],
    ['Big Breasts', '巨乳', 'おっぱい', 'Heroine with Big Breasts'],
    ['Huge Breasts', '爆乳', '巨乳/爆乳', 'Heroine with Huge Breasts'],
    ['Breast Expansion', '乳房膨胀'],
    ['Blonde', '金发', '金髪'],
    ['Long Hair', '长发', 'ロングヘア'],
    ['Sisters', '姐妹', '姉妹'],
    ['Married Woman', '人妻'],
    ['Futanari', '扶她', 'フタナリ', 'Futanari Heroine'],
    ['Succubus', '魅魔', 'サキュバス/淫魔', 'サキュバス'],
    ['Body Horror', '身体恐怖'],
    ['Ryona', '猎奇', 'リョナ'],
    ['Rape', '强奸', '強姦'],
    ['Non-consensual', '非自愿', '合意なし', '命令/無理矢理'],
    ['Degradation', '凌辱'],
    ['Humiliation', '羞辱', '屈辱', '羞恥/恥辱'],
    ['Femdom', '调教', 'しつけ'],
    ['Bondage', '束缚', '拘束', '首輪/鎖/拘束具'],
    ['SM', 'SM', 'BDSM'],
    ['Group', '群体性爱', '乱交', '複数プレイ/乱交', '多P', 'Group Sex'],
    ['Gang Bang', '多人围攻', '回し', 'Gangbang'],
    ['Nakadashi', '内射', '中出し', '中出'],
    ['Defloration', '破处', '初体験'],
    ['Virgin', '处女', '処女'],
    ['Lesbian Sex', '女同性行为', 'レズ', '百合性爱'],
    ['Anal', '肛交', 'アナル', 'Anal Sex'],
    ['Blowjob', '口交', 'フェラチオ'],
    ['Paizuri', '乳交', 'パイズリ'],
    ['Bukkake', '颜射', 'ぶっかけ'],
    ['Scat', '排泄物', '脱粪', '脱糞'],
    ['Urination', '排尿', '放尿/おしっこ'],
    ['Squirting', '潮吹', '潮吹き'],
    ['Exhibitionism', '露出', '暴露癖'],
    ['Cross-section', '断面图', '断面図'],
    ['Multiple Penetration', '多重插入'],
    ['Pantyhose', '连裤袜', 'パンスト'],
    ['Inflation', '膨胀'],
    ['Machinery', '机械', '機械責め']
  ];

  const fold = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const labels = new Map();
  const aliases = new Map();
  const upstream = new Map();
  const translatedAliases = new Map();
  for (const [en, zh, ...names] of concepts) {
    const key = fold(en);
    labels.set(key, { en, zh });
    for (const name of [en, zh, ...names]) aliases.set(fold(name), key);
  }

  const keyFor = key => aliases.get(key) || translatedAliases.get(key) || key;

  function install(dictionary) {
    upstream.clear();
    translatedAliases.clear();
    const reverse = new Map();
    for (const { k, v } of dictionary) {
      const english = fold(k);
      const key = aliases.get(english) || english;
      const translations = v.split(/[;；]/).map(value => value.trim()).filter(Boolean);
      const zh = translations[0]?.replace(/[（(]见[^）)]*[）)]/g, '').trim();
      if (!zh) continue;
      upstream.set(key, { en: k.charAt(0).toUpperCase() + k.slice(1), zh: zh.length > 20 ? labels.get(key)?.zh || zh : zh });
      for (const value of [zh, ...translations]) {
        const other = fold(value);
        if (!other || other === english || other.length > 24) continue;
        reverse.set(other, reverse.has(other) && reverse.get(other) !== key ? null : key);
      }
    }
    for (const [name, key] of reverse) if (key) translatedAliases.set(name, key);
  }

  function describe(name, group = '', language = 'en') {
    let value = String(name ?? '').normalize('NFKC').trim();
    if (group === 'ggbases') value = value.replace(/\s*\(\d+\)$/, '').trim();
    if (!value) return null;
    const key = keyFor(fold(value));
    const translated = upstream.get(key);
    const known = labels.get(key);
    const label = language === 'zh-CN'
      ? translated?.zh || known?.zh || known?.en || value
      : known?.en || translated?.en || value;
    return { key, label };
  }

  return { describe, fold, install, keyFor };
})();
