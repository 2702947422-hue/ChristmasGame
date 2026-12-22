"""重新裁字：页面上改了文字以后运行一次，把新出现的字补进字库。

    python vendor/fonts/subset.py

第一次运行前装好依赖：python -m pip install fonttools brotli

做的事：
1. 从 Google Fonts 的 GitHub 仓库下载两款字体的原版 ttf（只下载一次，存在系统临时文件夹里）
2. 扫描网站根目录下的 .html 和 .js（跳过 _ 开头的临时文件）：写了 "ZCOOL QingKe HuangYou" 的页面算庆科黄油体，
   写了 "ZCOOL KuaiLe" 的算快乐体；music.js 是所有页面共用的，两款都算
3. 生成 kuaile.woff2、qingke.woff2（只含用到的字）和 kuaile-full.woff2（快乐体完整版）
4. 重写 fonts.css 里每款字体的字符范围
"""
import os
import sys
import tempfile
import urllib.request

try:
    from fontTools import subset
    from fontTools.ttLib import TTFont
except ImportError:
    sys.exit('缺少 fonttools，先运行：python -m pip install fonttools brotli')

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(tempfile.gettempdir(), 'christmas-game-fonts')
BASE = 'https://github.com/google/fonts/raw/main/ofl/'
FONTS = {  # 输出文件名: (页面里写的字体名, 原版字体在 Google Fonts 仓库里的路径)
    'kuaile': ('ZCOOL KuaiLe', 'zcoolkuaile/ZCOOLKuaiLe-Regular.ttf'),
    'qingke': ('ZCOOL QingKe HuangYou', 'zcoolqingkehuangyou/ZCOOLQingKeHuangYou-Regular.ttf'),
}
SHARED = ['music.js']  # 每个页面都会用到的脚本
EXTRA = set(chr(c) for c in range(0x20, 0x7F)) | set('，。、！？：；“”‘’（）《》【】…—·～￥　「」『』〜')


def source(path):
    os.makedirs(CACHE, exist_ok=True)
    dst = os.path.join(CACHE, os.path.basename(path))
    if not os.path.exists(dst):
        print('下载', BASE + path)
        urllib.request.urlretrieve(BASE + path, dst + '.part')
        os.replace(dst + '.part', dst)
    return dst


def ranges(cps):
    cps, out, i = sorted(cps), [], 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1:
            j += 1
        out.append('U+%X' % cps[i] if i == j else 'U+%X-%X' % (cps[i], cps[j]))
        i = j + 1
    return ', '.join(out)


def main():
    pages = [f for f in os.listdir(ROOT) if f.endswith(('.html', '.js')) and not f.startswith('_')]  # _ 开头的是临时文件
    text = {f: open(os.path.join(ROOT, f), encoding='utf-8').read() for f in pages}
    css = open(os.path.join(HERE, 'fonts.css'), encoding='utf-8').read()
    for name, (family, path) in FONTS.items():
        used = [f for f in pages if family in text[f] and f not in SHARED]
        chars = set(EXTRA)
        for f in used + [f for f in SHARED if f in text]:
            chars |= set(text[f])
        src = source(path)
        font = TTFont(src)
        have = sorted(c for c in map(ord, chars) if c in font.getBestCmap())
        opts = subset.Options()
        opts.flavor, opts.layout_features, opts.name_IDs, opts.notdef_outline = 'woff2', ['*'], ['*'], True
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=have)
        sub.subset(font)
        out = os.path.join(HERE, name + '.woff2')
        font.flavor = 'woff2'
        font.save(out)
        print(f'{name}.woff2  {len(have)} 个字  {os.path.getsize(out) // 1024} KB  （{"、".join(used)}）')
        # 换掉 fonts.css 里这一款子集的 unicode-range
        key = f'src: url("{name}.woff2") format("woff2"); font-display: swap; unicode-range: '
        a = css.index(key) + len(key)
        css = css[:a] + ranges(have) + css[css.index(';', a):]
        if name == 'kuaile':  # 快乐体完整版，给用户自己输入的字备用
            full = TTFont(src)
            full.flavor = 'woff2'
            full.save(os.path.join(HERE, 'kuaile-full.woff2'))
    open(os.path.join(HERE, 'fonts.css'), 'w', encoding='utf-8', newline='\n').write(css)
    print('fonts.css 已更新')


if __name__ == '__main__':
    main()
