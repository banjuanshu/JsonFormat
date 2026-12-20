# 独立网页版

站点为 `json.001024.com`。根路径和 `/editor.html` 复用扩展的编辑器。浏览器在本地解析 JSON，站点只提供静态资源，主题偏好保存在当前站点的 localStorage 中。

## 输出与预览

在左侧工具栏点击 **Filter**，输入字段路径。空框按 Tab 可采用当前 JSON 的示例路径，输入时可用方向键和 Tab 选择提示。筛选保留匹配字段的层级，两栏都显示结果，左侧只读。可按逗号或换行下载匹配值。清空路径或关闭筛选即可恢复原文。

在 JSON 视图中，鼠标移到任一栏时，两栏同时高亮对应行。左侧行在折叠分支内时，右侧高亮该分支的起始行。

左右两栏上下滚动时按展开后的 JSON 行号双向联动。左侧滚到折叠内容时，右侧停在对应节点。转换为 XML、YAML、TOML 或输入行数与格式化结果不一致时，按滚动比例联动。横向滚动相互独立。

右侧可切换 JSON、XML、YAML 和 TOML，复制按钮会复制当前输出。JSON 默认解码转义，勾选 **Keep escapes** 后保留原始写法。XML 使用 `root` 根元素和 `item` 数组元素。TOML 用 `root` 包装顶层数组或标量，遇到 `null` 会转为字符串并提示。

点击编辑器右上角的 **JSON details** 信息按钮，查看 JSON 完整展开的行数和原始输入的 UTF-8 大小，折叠节点后还会显示可见行数。切换输出格式后仍按 JSON 统计。展开后达到 10,000 行时，树形视图只绘制屏幕内和附近的行，浏览器自带查找仅覆盖这些行。需要全文查找时可使用左侧输入框或插件的原文视图。

在格式化 JSON 中悬停 IP 地址 250 毫秒后，浮窗显示版本和地址类型。内网及特殊用途地址只在本地识别。公网地址通过 `https://json.001024.com/ipquery?ip=…` 查询归属地、运营商和参考坐标，查询不携带其他 JSON 字段、Cookie 或来源页地址。IP 可能出现在服务访问日志里。查询失败时仍显示本地信息。站点容器通过 Docker 宿主机端口 `10180` 访问已有的 ip-query 服务。

在格式化 JSON 中悬停图片链接 250 毫秒后，浏览器向图片地址发起请求，不发送来源页地址。支持 URL 路径以 `.avif`、`.bmp`、`.gif`、`.ico`、`.jpg`、`.jpeg`、`.png`、`.svg` 或 `.webp` 结尾的 HTTP(S) 链接，也支持图片名后带 `/p1032_l5` 这类规格路径的链接。预览和下载请求会保留完整路径，文件名取自规格路径之前的图片名。

浮窗显示文件名、原始宽高、文件大小、MIME 类型、宽高比、总像素和来源域名。若预览请求未提供大小或类型，浏览器只向图片原地址补发一次 `HEAD` 请求，不带凭据、不跟随重定向。能读到最后修改时间时也会显示。跨域限制或服务器不支持时，缺失的大小和类型显示为 `Unknown`。

鼠标移入浮窗后可复制图片（PNG）或下载原文件。点击按钮时可能需要重新读取原图。浏览器限制跨域读取或剪贴板写入时，可在预览图上右键复制或另存为。

悬停路径以 `.mp4` 结尾的链接 250 毫秒后，视频会静音自动播放。浮窗显示文件名、分辨率、时长、大小、MIME 类型、宽高比、总像素和来源域名，能获取完整文件大小时还会按文件大小和时长估算平均码率。分段加载的视频会通过一次同地址的 `HEAD` 请求补查完整大小，不使用片段大小。移入浮窗可操作播放器，移出链接和浮窗后停止加载和播放。

## 通过链接打开 JSON

将 JSON 字符串用 `encodeURIComponent` 编码一次，放在 `#json=` 后面。[打开示例](https://json.001024.com/#json=%7B%22ok%22%3Atrue%7D)

```js
const json = JSON.stringify({ name: "示例", items: [1, 2] });
const url = "https://json.001024.com/#json=" + encodeURIComponent(json);
```

已有 JSON 字符串时直接编码即可。打开链接或切换片段会自动格式化并展示树形视图，解析失败时保留原文。页面只读取 URL 片段，浏览器不会把片段随 HTTP 请求发送。请勿使用 `?json=`，查询参数会随请求发送。完整链接可能保存在浏览器历史中，避免放入敏感数据。

## 自动发布

私有仓库 [xxx/JsonFormat](https://git.banjuanshu.com/xxx/JsonFormat) 使用 Gitea Actions。提交更改后执行以下命令。

```bash
git push gitea master
```

推送到 Gitea 的 `master` 时，编辑器页面、引用的资源、容器构建文件、发布脚本或工作流发生变化会触发部署。完整路径见 [deploy.yml](../.gitea/workflows/deploy.yml)。也可在 Actions 中选择 **Deploy JSON Editor**，手动运行 `master` 分支。

阿里云 Runner 检出触发提交，使用提交 SHA 标记镜像并运行 `web/deploy.sh`。GitHub 的 `origin` 保持独立，单独推送到 GitHub 不会发布网站。

## 手动发布

在服务器项目目录执行以下命令。需要 Docker、Bash 和 flock。

```bash
bash web/deploy.sh
docker inspect -f '{{.State.Health.Status}}' json-editor
curl -fsS http://127.0.0.1:8091/health >/dev/null
```

脚本默认用 UTC 时间标记镜像，可传入唯一标签。构建完成后替换单个 `json-editor` 容器，健康检查通过后更新 `json-editor:latest`，启动失败时尝试恢复原镜像。

从开发机发布时，先将以下文件同步到服务器的 `/opt/json-editor`，保持相对路径。将 `$JSON_HOST` 设置为本机已配置的 SSH 主机别名。

```bash
set -o pipefail
COPYFILE_DISABLE=1 tar -cf - editor.html css/editor.css css/json-core.css \
    js/editor.js js/filter.js js/ip.js js/ui.js js/formatter.js js/convert.js img/json48.png \
    web/Dockerfile web/Dockerfile.dockerignore web/deploy.sh web/nginx.conf |
  ssh "$JSON_HOST" 'cd /opt/json-editor && tar -xf - && bash web/deploy.sh'
```

## 入口与证书

OpenResty 将请求转发到宿主机回环地址 `127.0.0.1:8091`。域名解析、HTTP 验证路径和 TLS 证书由服务器单独维护。发布页面时无需重载 OpenResty。浏览器剪贴板功能需要 HTTPS 或 localhost。

扩展打包仍使用 `node build.js`，不包含本目录。
