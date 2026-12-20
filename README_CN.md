# JSON Format

**在 Chrome 里直接读懂接口响应，批量提取字段，找出两次请求之间的变化。**

打开返回 JSON 对象或数组的接口地址，扩展会自动把整段响应排成一棵可折叠的树。你可以在原页面核对图片、导出一列 ID，或对比上一次的结果，省去来回复制整段 JSON 的步骤。

**[安装 Chrome 扩展](https://chromewebstore.google.com/detail/json-format/cacimhdphkcihjfpnpmmndgjjnnfoobm)** · [在线试用](https://json.001024.com/) · [观看 35 秒演示](https://www.youtube.com/watch?v=9PYJRRRqBBY) · [English](README.md)

![接口响应页中，悬停在相册封面链接上即可查看图片、尺寸和文件大小](store-assets-3.3/screenshots/01-image-preview.png)

## 直接在响应里核对数据

- **返回的封面图对吗？** 悬停图片链接就能预览，查看尺寸和可用的文件信息。MP4 链接支持静音预览，色值旁会显示色块。
- **这个字段属于哪一层？** 用 **Expand to level** 先看外层结构，再点击箭头或节点右侧空白处展开分支。折叠后保留原行号，方便和同事对照。
- **只需要其中一个对象？** 右键选择 **Copy node JSON**，也可以单独复制字段名或值。想确认接口原样返回了什么，切到 **Raw** 即可。

## 试一试，提取相册里的全部图片 ID

[在网页版打开示例数据](https://json.001024.com/#json=%7B%22photos%22%3A%5B%7B%22id%22%3A2401%2C%22title%22%3A%22Sunset%20Lake%22%7D%2C%7B%22id%22%3A2402%2C%22title%22%3A%22Boreal%20Forest%22%7D%5D%7D)，无需安装扩展。

1. 点 **Filter**，输入 `photos.i`，按 **Tab** 补全为 `photos.id`。路径会匹配整个数组，无需逐个填写下标。
2. 两栏都只显示匹配的分支，保留原来的层级和顺序。筛选期间左侧只读，关闭筛选即可恢复原文。
3. 按用途选择结果。要把数据交给另一个接口，用 **Copy JSON**。只需要 ID 列表，选一种文本格式下载。

| 操作 | 示例结果（JSON 省略缩进） |
| --- | --- |
| **Copy JSON** | `{"photos":[{"id":2401},{"id":2402}]}` |
| **Comma list** | `2401,2402` |
| **One per line** | 第一行是 `2401`，第二行是 `2402` |

扩展的响应页也能在右侧 **Filter by field** 中[筛选并导出字段](store-assets-3.3/screenshots/03-filter-and-export.png)。文本下载直接拼接字段值，保留值内的逗号和换行，对象和数组写成紧凑 JSON。

## 接口更新后，哪些字段变了？

在 Chrome 中再次打开接口，点右侧 **History**，选择同一站点之前的记录。左边是当前响应，右边是历史响应。两边同步滚动和折叠，新增、删除和修改的字段分别标出。

下图中，`published` 从 `false` 变成了 `true`，图片宽度从 `960` 变成了 `1440`。还可以看到新增的 `featured` 和已删除的 `draft`。

![当前响应与历史响应并排显示，突出标记发布状态、图片尺寸和字段增删](store-assets-3.3/screenshots/04-history-diff.png)

## 手头只有一段 JSON？

点击扩展图标、按 `Alt + J`，或打开[网页版编辑器](https://json.001024.com/)。把日志或开发者工具里的 JSON 粘到左侧，右边会显示格式化结果。**自动接管接口响应和历史对比需要 Chrome 扩展。**

- [双栏编辑器](store-assets-3.3/screenshots/02-editor-and-copy.png)支持联动滚动。在 JSON 视图中，鼠标移到任一栏，两边会同时高亮对应行。
- 勾选 **Keep escapes** 可保留 `\u4e2d` 等原始写法。切换输出格式可直接复制 XML、[YAML](store-assets-3.3/screenshots/05-yaml-dark.png) 或 TOML。TOML 会将 `null` 转为字符串 `"null"` 并显示提示。
- 完整展开达到 10,000 行时，树形视图仅渲染可视区域及附近的行。浏览器查找只能匹配已渲染的行，全文检索请用左侧输入框或响应页的 **Raw** 视图。

## 数据与隐私

格式化、筛选和对比在浏览器内完成。扩展把响应内容和 URL 保存在当前站点的 `localStorage` 中，最多保留最近 17 条。可在 **History** 旁点击 **Clear all** 清除该站点的记录。

悬停媒体链接会请求原地址。悬停公网 IP 时，若无缓存，扩展或网页版会将该 IP 发送至 `json.001024.com/ipquery` 查询归属地和运营商。内网和特殊用途地址仅在本地识别。

## 从源码运行

克隆仓库后，打开 `chrome://extensions/`，开启**开发者模式**，点击**加载已解压的扩展程序**，选择包含 `manifest.json` 的项目根目录。

如需生成扩展包，在项目根目录执行以下命令。输出文件为 `JsonFormat.zip`。

```bash
npm ci
node build.js
```

[网页版使用与部署说明](web/README.md) · ISC 许可证
