# GrapesJS Storage Manager

## 配置

```js
storageManager: {
  type: 'local', // local | remote
  autosave: true,
  autoload: true,
  stepsBeforeSave: 1,
  options: {
    local: { key: 'gjsProject' },
    remote: { urlStore: '...', urlLoad: '...' },
  },
}
```

禁用：`storageManager: false`

## Project Data

- JSON 格式，包含 styles、pages 等
- **仅用 project data 做持久化**，不要依赖 HTML/CSS 作为加载源

```js
const projectData = editor.getProjectData();
editor.loadProjectData(projectData);
```

## 手动存储/加载

```js
await editor.store();
const data = await editor.load();
```

## Local Storage

```js
options: {
  local: {
    key: `gjsProject-${projectId}`;
  }
}
```

## Remote Storage

```js
storageManager: {
  type: 'remote',
  options: {
    remote: {
      urlLoad: projectEndpoint,
      urlStore: projectEndpoint,
      fetchOptions: (opts) => (opts.method === 'POST' ? { method: 'PATCH' } : {}),
      onStore: (data) => ({ id: projectID, data }),
      onLoad: (result) => result.data,
    },
  },
}
```

- Store：POST，期望 200
- Load：GET，返回 project data JSON

## 自定义存储

```js
editor.Storage.add('session', {
  async load(options = {}) {
    return JSON.parse(sessionStorage.getItem(options.key));
  },
  async store(data, options = {}) {
    sessionStorage.setItem(options.key, JSON.stringify(data));
  }
});
```

## 常见场景

### 跳过初始加载

```js
grapesjs.init({
  projectData: projectData || { pages: [{ component: '...' }] },
  storageManager: { type: 'remote' }
});
```

### 存储时附带 HTML/CSS

```js
remote: {
  onStore: (data, editor) => ({
    id: projectID,
    data,
    pagesHtml: editor.Pages.getAll().map((p) => ({
      html: editor.getHtml({ component: p.getMainComponent() }),
      css: editor.getCss({ component: p.getMainComponent() }),
    })),
  }),
}
```
