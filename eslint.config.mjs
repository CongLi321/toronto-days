// 只查一件事：React 钩子的调用顺序（放在提前 return 之后、放在条件里都会在运行时出错，而类型检查发现不了）。
// 用法：npm run lint
import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['.next/**', 'node_modules/**', 'server/**', 'public/**'] },
  {
    files: ['app/**/*.ts', 'app/**/*.tsx'],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { 'react-hooks': hooks, '@typescript-eslint': tseslint.plugin },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: { 'react-hooks/rules-of-hooks': 'error' },
  },
];
