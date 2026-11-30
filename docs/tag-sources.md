# Tag sources and translations

Trove stores the source tag names. New VNDB and DLsite lookups also keep the provider's tag IDs when available. The tag picker and item details resolve the same keys and use the current interface language. Existing tags can be matched by name, so updating the translation dictionaries applies to them without a metadata lookup.

| Catalog | Labels and matching |
| --- | --- |
| DLsite | Official Japanese, English, and Simplified Chinese genre lists are joined by genre ID. Trove checks the doujin and commercial catalogues. A small fallback table uses labels verified on official product pages when a genre is missing or the English list shows its original name. Localized labels from the live lists take precedence. [DLsite genre list](https://www.dlsite.com/maniax/genre/list/?locale=zh_CN) |
| Steam | The English and Simplified Chinese popular tag lists are joined by Steam tag ID. [Steam tag list](https://store.steampowered.com/tagdata/populartags/english) |
| VNDB | The community translation takes precedence for matching VNDB IDs, followed by VNDB Profile Search and unambiguous name matches from VNDBTranslatorLib. [VNDB Chinese Translation](https://github.com/mokurin000/vndb_chinese_translation) · [VNDB Profile Search](https://github.com/JodieRuth/VNDB-Profile-Search/blob/main/public/data/LICENSE-TRANSLATIONS.txt) · [VNDBTranslatorLib](https://greasyfork.org/en/scripts/445990-vndbtranslatorlib) |
| 2DFan and GGBases | Known aliases can use the same labels as the other sources. Trove keeps unfamiliar names from these sources as written. [2DFan](https://2dfan.com/) · [GGBases](https://www.ggbases.com/) |

Trove also uses the community E-Hentai / ExHentai glossary and its own explicit aliases. Similar terms from different sources are matched only when their spelling or a known alias identifies the same tag. [E-Hentai / ExHentai glossary](https://github.com/scooderic/exhentai-tags-chinese-translation)

VNDB Profile Search contributors publish their translation text under CC BY 4.0. The source's labels are retrieved when Trove checks for dictionary updates. VNDB identifiers and original names remain subject to their source terms. [Translation license](https://github.com/JodieRuth/VNDB-Profile-Search/blob/main/public/data/LICENSE-TRANSLATIONS.txt)

Trove loads the local cache at startup. A background check runs for each glossary whose last successful check is at least seven days old. **Update translations** checks immediately, independently of **Update tags**. If a source fails or returns a substantially incomplete list, Trove uses its last accepted copy. For tags with stable IDs, the cache also keeps recently seen names for matching older entries after a rename.
