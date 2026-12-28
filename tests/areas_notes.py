"""Не отстали ли конспекты областей от кода (docs/areas, 28.12.2026).

Конспекту верят вместо чтения кода, поэтому отставший конспект хуже отсутствующего. Проверка смотрит в Git и ничего не меняет.
Сверху конспекта две строки: «Файлы области:» с путями в обратных кавычках (после слова «кроме» — исключения; путь соседнего
репозитория начинается с его имени) и «Сверено с кодом: `<коммит>`». Ошибка, если после этого коммита файлы области меняли без
конспекта, если файл числится за двумя областями, если путь или ссылка ведут в никуда, если конспекта нет в карте или он
длиннее страницы. Отдельно, не ошибкой: код, который меняли за последний месяц, а хозяина у него нет.

    python -B tests/areas_notes.py                       # этот репозиторий
    python -B tests/areas_notes.py ../tv-palette         # и другой, у которого есть docs/areas
"""
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
NEIGHBOURS = ('tv-palette', 'TRADING')
NOT_NOTES = {'README.md', 'SISTEMA.md'}
MAX_BYTES = 9 * 1024
CODE = ('.py', '.js', '.mjs', '.ps1', '.pine', '.css', '.html')
NOT_CODE = ('tests/', 'lab/dist/', 'design/sozvezdiya-24/', 'studies/', 'integration/', 'meaning/', 'spec/', 'parts/', 'attempts/', 'notes/')


def git(root, *args):
    out = subprocess.run(['git', '-c', 'core.quotepath=off', *args], cwd=root, capture_output=True)
    if out.returncode:
        raise SystemExit(out.stderr.decode('utf-8', 'replace').strip())
    return out.stdout.decode('utf-8', 'replace').splitlines()


def area_paths(text):
    """The pathspecs of the «Файлы области:» line, exclusions already in git's own form."""
    line = next((s for s in text.splitlines() if s.lstrip('*- ').startswith('Файлы области:')), '')
    own, _, but = line.partition(' кроме ')
    names = lambda s: re.findall(r'`([^`]+)`', s)
    return names(own), [':(exclude)' + p for p in names(but)]


def check(this, root, map_text, repos, owner):
    bad = []
    if git(root, 'rev-parse', '--is-shallow-repository') == ['true']:
        return 0, [f'{this}: неглубокая копия, отставания не видно; нужна вся история (git fetch --unshallow)']
    notes = sorted(p for p in (root / 'docs' / 'areas').glob('*.md') if p.name not in NOT_NOTES)
    if not notes:
        bad.append(f'{this}: конспектов нет')
    for note in notes:
        rel = note.relative_to(root).as_posix()
        name, text = f'{this}/{rel}', note.read_text(encoding='utf-8')
        if note.name not in map_text:
            bad.append(f'{name}: нет в карте docs/areas/README.md')
        if note.stat().st_size > MAX_BYTES:
            bad.append(f'{name}: {note.stat().st_size} байт, больше страницы ({MAX_BYTES}); сократить')
        for link in re.findall(r'\]\(([^)#\s]+)', text):
            if '://' not in link and not (note.parent / link).exists():
                bad.append(f'{name}: ссылка в никуда {link}')
        own, but = area_paths(text)
        if not own:
            bad.append(f'{name}: нет строки «Файлы области:»')
            continue
        seen = re.search(r'Сверено с кодом: `([0-9a-f]{7,40})`', text)
        if not seen:
            bad.append(f'{name}: нет строки «Сверено с кодом: `<коммит>`»')
            continue
        with_note = set(git(root, 'log', '--format=%h', '--', rel))  # код и конспект одним коммитом: конспект не отстал
        for repo_name, repo in repos.items():
            there = [p.removeprefix(repo_name + '/') for p in own if p.startswith(repo_name + '/')]
            if repo == root:
                there = [p for p in own if p.split('/')[0] not in NEIGHBOURS]
            if not there:
                continue
            for path in there:
                if not git(repo, 'ls-files', '--', path):
                    bad.append(f'{name}: в {repo_name} нет {path}')
            for path in git(repo, 'ls-files', '--', *there, *but):
                if owner.setdefault((repo_name, path), note.name) != note.name:
                    bad.append(f'{name}: {path} уже числится за {owner[repo_name, path]}')
            since = [f'{seen[1]}..HEAD'] if repo == root else \
                ['--since=' + git(root, 'log', '-1', '--format=%cI', seen[1])[0]]
            newer = [c for c in git(repo, 'log', '--no-merges', '--format=%h %ad %s', '--date=short', *since, '--', *there, *but)
                     if c.split()[0] not in with_note]
            if newer:
                bad.append(f'{name}: отстал на {len(newer)} коммит(ов) в {repo_name}; поправь конспект и впиши новый коммит:\n'
                           + '\n'.join('      ' + c for c in newer[:5]))
    return len(notes), bad


def orphans(repo_name, repo, owner):
    changed = set(git(repo, 'log', '--no-merges', '--since=30.days', '--name-only', '--format='))
    alive = set(git(repo, 'ls-files'))
    return sorted(p for p in changed & alive if p.endswith(CODE) and not p.startswith(NOT_CODE) and (repo_name, p) not in owner)


def main():
    repos = {}
    for root in [HERE] + [Path(a).resolve() for a in sys.argv[1:]]:  # имя из адреса: рабочая копия может зваться как угодно
        url = (git(root, 'remote', '-v') or [f'- {root.name}'])[0].split()[1]
        repos[url.rstrip('/').removesuffix('.git').rsplit('/', 1)[-1]] = root
    map_text = (HERE / 'docs' / 'areas' / 'README.md').read_text(encoding='utf-8')
    total, bad, owner = 0, [], {}
    for repo_name, root in repos.items():
        n, found = check(repo_name, root, map_text, repos, owner)
        total, bad = total + n, bad + found
    for line in bad:
        print('  !!  ' + line)
    for repo_name, repo in repos.items():
        free = orphans(repo_name, repo, owner)
        if free:
            print(f'  ··  {repo_name}: менялись за месяц, а хозяина в конспектах нет ({len(free)}): ' + ', '.join(free))
    print(f'{"ALL GOOD" if not bad else "ЕСТЬ ЗАМЕЧАНИЯ: " + str(len(bad))} · конспектов {total}')
    return 1 if bad else 0


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    raise SystemExit(main())
