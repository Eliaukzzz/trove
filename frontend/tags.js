const catalogTags = (() => {
  // These explicit equivalents can share one key across different catalogues.
  const concepts = [
    ['3D', '3D', '3D作品'],
    ['2D', '2D', '2D作品'],
    ['Adventure', '冒险', 'ADV', 'アドベンチャー'],
    ['RPG', '角色扮演', 'Role-playing', 'Role Playing', 'ロールプレイング', '角色扮演游戏'],
    ['Simulation', '模拟', 'SLG', 'SIM', 'Simulation Game', 'シミュレーション', '模拟经营'],
    ['Action', '动作', 'ACT', 'アクション'],
    ['Visual Novel', '视觉小说', 'ビジュアルノベル', '视觉小说游戏'],
    ['Digital Novel', '电子小说', 'デジタルノベル'],
    ['Other Games', '其他游戏', 'その他ゲーム'],
    ['Fantasy', '奇幻', 'ファンタジー', '幻想'],
    ['Comedy', '喜剧', 'コメディ', '搞笑'],
    ['Romance', '恋爱', '恋愛'],
    ['Pure Love', '纯爱', '純愛', 'ラブラブ/あまあま'],
    ['Story Rich', '剧情丰富', '丰富剧情'],
    ['Choices Matter', '选择决定走向', '选择取向'],
    ['Choose Your Own Adventure', '自选历险体验', '选择你自己的冒险'],
    ['Dialogue', '对话'],
    ['Multiple Endings', '多结局', '多个结局', 'マルチエンディング'],
    ['Bad Ending(s)', '坏结局', 'Bad Ending', 'バッドエンド'],
    ['Linear Plot', '线性剧情'],
    ['Harem Ending', '后宫结局'],
    ['Harem', '后宫', 'ハーレム'],
    ['Singleplayer', '单人', 'Single Player', 'シングルプレイ'],
    ['Indie', '独立游戏', 'インディー'],
    ['Doujin', '同人', '同人作品'],
    ['Anime', '动漫', 'アニメ', '动画风格'],
    ['Video', '视频', '動画'],
    ['Pixel Art', '像素画', '像素', 'ドット', 'ドット絵'],
    ['RPG Maker', 'RPG 制作大师', 'ツクール', 'RPGツクール'],
    ['Otome', '乙女向', '乙女ゲーム'],
    ['Nukige', '拔作', '抜きゲー', '抜きゲ'],
    ['AI Translation', 'AI 翻译', 'AI翻译', 'AI翻訳'],
    ['Machine Translation', '机器翻译', '普通机翻', '機械翻訳'],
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
    ['Office Lady', '职场女性', 'OL', 'オフィスレディ'],
    ['Adult Heroine', '成年女主角'],
    ['Fighting Heroine', '战斗女主角'],
    ['Female Warrior', '女战士'],
    ['Female Knight', '女骑士'],
    ['Genius Heroine', '天才女主角'],
    ['Mahou Shoujo Heroine', '魔法少女女主角'],
    ['Mahou Shoujo Protagonist', '魔法少女主角'],
    ['Magical Girl', '魔法少女', 'Mahou Shoujo'],
    ['Transformation', '变身', '変身', 'Transformation Sequence(s)'],
    ['Transforming Heroine', '变身女主角', '変身ヒロイン'],
    ['Monster Girl', '魔物娘', 'モンスター娘'],
    ['Demon', '恶魔', 'Demons', '悪魔'],
    ['Half-Orc', '半兽人'],
    ['Miko', '巫女'],
    ['Nun', '修女', 'シスター'],
    ['Princess', '公主', 'お姫様', 'Princess Heroine'],
    ['Magic', '魔法'],
    ['Combat', '战斗', '戦闘'],
    ['Medieval', '中世纪', '中世'],
    ['Alternate World', '架空世界'],
    ['Isekai', '异世界', '異世界'],
    ['Cute', '可爱', 'かわいい'],
    ['Sweet', '甜蜜'],
    ['Madness', '疯狂'],
    ['Character Raising', '育成'],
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
    ['Dark Skin', '深色皮肤', '黑皮'],
    ['Long Hair', '长发', 'ロングヘア'],
    ['Sisters', '姐妹', '姉妹'],
    ['Married Woman', '人妻'],
    ['Futanari', '扶她', 'フタナリ', 'Futanari Heroine'],
    ['Succubus', '魅魔', 'サキュバス/淫魔', 'サキュバス'],
    ['Body Horror', '身体恐怖'],
    ['Ryona', '猎奇', 'リョナ'],
    ['Rape', '强奸', '強姦'],
    ['Sexual Assault', '侵犯'],
    ['Coercion', '强迫'],
    ['Non-consensual', '非自愿', '合意なし', '命令/無理矢理'],
    ['Degradation', '凌辱'],
    ['Cruelty', '鬼畜'],
    ['Gore', '血腥'],
    ['Intense', '过激'],
    ['Extreme Content', '重口'],
    ['Humiliation', '羞辱', '屈辱', '羞恥/恥辱'],
    ['Femdom', '调教', 'しつけ'],
    ['Bondage', '束缚', '拘束', '首輪/鎖/拘束具'],
    ['SM', 'SM', 'BDSM'],
    ['Group', '群体性爱', '乱交', '複数プレイ/乱交', '多P', 'Group Sex'],
    ['Threesome', '三人性行为', '3P', '3Pプレイ'],
    ['Gang Bang', '多人围攻', '回し', 'Gangbang'],
    ['Nakadashi', '内射', '中出し', '中出'],
    ['Defloration', '破处', '初体験'],
    ['Virgin', '处女', '処女'],
    ['Lesbian Sex', '女同性行为', 'レズ', '百合性爱'],
    ['Anal', '肛交', 'アナル', 'Anal Sex'],
    ['Blowjob', '口交', 'フェラチオ'],
    ['Glory Hole', '寻欢洞'],
    ['Wall Hole', '壁穴'],
    ['Double Penetration', '双重插入'],
    ['Paizuri', '乳交', 'パイズリ'],
    ['Bukkake', '颜射', 'ぶっかけ'],
    ['Scat', '排泄物', '脱粪', '脱糞'],
    ['Urination', '排尿', '放尿/おしっこ'],
    ['Squirting', '潮吹', '潮吹き'],
    ['Exhibitionism', '露出', '暴露癖'],
    ['Cross-section', '断面图', '断面図'],
    ['Multiple Penetration', '多重插入'],
    ['Pantyhose', '连裤袜', 'パンスト'],
    ['Erotic Lingerie', '情趣内衣'],
    ['Garter Stockings', '吊带袜'],
    ['Lewd Mark', '淫纹', '淫紋'],
    ['Adult Anime Adaptation', '里番化'],
    ['Adult Live-Action Adaptation', 'AV化'],
    ['Inflation', '膨胀'],
    ['Machinery', '机械', '機械責め']
  ];

  const fold = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').replace(/[’‘]/gu, "'").toLowerCase();
  const labels = new Map();
  const aliases = new Map();
  const upstream = new Map();
  const translatedAliases = new Map();
  const localized = new Map();
  const sourceAliases = new Map();
  const identityAliases = new Map();
  const sourceLookups = new Map();
  const searchNames = new Map();
  for (const [en, zh, ...names] of concepts) {
    const key = fold(en);
    labels.set(key, { en, zh });
    for (const name of [en, zh, ...names]) aliases.set(fold(name), key);
  }

  const equivalent = key => aliases.get(key) || translatedAliases.get(key);
  const keyFor = key => equivalent(key) || identityAliases.get(key) || sourceAliases.get(key) || key;
  const matches = (key, query) => key.includes(query) || searchNames.get(key)?.some(name => name.includes(query));
  const han = /\p{Script=Han}/u;
  const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

  function install({ ehtags = [], vndb = [], dlsite = [], steam = [] } = {}) {
    upstream.clear();
    translatedAliases.clear();
    localized.clear();
    sourceAliases.clear();
    identityAliases.clear();
    sourceLookups.clear();
    searchNames.clear();
    const reverse = new Map();
    for (const { k, v } of ehtags) {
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

    for (const [source, rows] of [['dlsite', dlsite], ['steam', steam], ['vndb', vndb]]) {
      const byName = new Map();
      const byId = new Map();
      for (const row of rows) {
        const names = [row.ja, row.en, row.zh, ...(row.aliases || [])].map(fold).filter(Boolean);
        if (!names.length) continue;
        const shared = [row.ja, row.en, ...(row.aliases || [])].map(name => equivalent(fold(name))).find(Boolean);
        const identity = row.id ? source + ':' + row.id : '';
        const key = shared || identity || source + ':' + names[0];
        if (identity) {
          byId.set(String(row.id), key);
          identityAliases.set(identity, key);
        }
        for (const name of names) {
          if (!byName.has(name)) byName.set(name, key);
          else if (byName.get(name) !== key) byName.set(name, null);
        }
        const shown = localized.get(key) || {};
        localized.set(key, {
          en: shown.en || row.en, zh: shown.zh || row.zh,
          original: shown.original || row.ja || row.en || row.zh
        });
        searchNames.set(key, [...new Set([...(searchNames.get(key) || []), ...names])]);
      }
      sourceLookups.set(source, { byName, byId });
      for (const [name, key] of byName) {
        if (source === 'vndb' && key?.startsWith('vndb:') && !byId.has(key.slice('vndb:'.length))) continue;
        if (!sourceAliases.has(name)) sourceAliases.set(name, key);
        else if (sourceAliases.get(name) !== key) sourceAliases.set(name, null);
      }
    }
  }

  function describe(name, source = '', language = 'en', id = '') {
    let value = String(name ?? '').normalize('NFKC').trim();
    if (source === 'ggbases') value = value.replace(/\s*\(\d+\)$/, '').trim();
    if (!value) return null;
    const sourceName = sourceLookups.get(source);
    const normalized = fold(value);
    const sourceKey = sourceName?.byName.get(normalized);
    const key = sourceName?.byId.get(String(id)) || sourceKey || (sourceKey === null ? normalized : keyFor(normalized));
    const preferred = localized.get(key);
    const translated = upstream.get(key);
    const known = labels.get(key);
    const choices = language === 'zh-CN'
      ? [preferred?.zh, translated?.zh, known?.zh]
      : [preferred?.en, known?.en, translated?.en];
    const label = choices.find(name => name && !kana.test(name) && han.test(name) === (language === 'zh-CN'))
      || (!source && preferred?.original) || value;
    return { key, label };
  }

  return { describe, fold, install, keyFor, matches };
})();
