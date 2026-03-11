# Railway Data Visualization Platform

基础的铁路线路可视化与标签编辑平台，基于OSM中的铁路数据，可自由对下载数据进行编辑。前端基于 React + Leaflet，后端使用 Python Flask 解析，并且写回编辑内容。

## 目录结构
- backend/ 后端服务（Flask）
- backend/data/osm/ 后端读取与写回的 OSM 文件目录
- backend/DownloadOsm.py OSM 省份数据下载脚本
- src/ 前端代码
- public/ 前端静态资源

## 环境依赖
- Node.js 18+（前端）
- Python 3.10+（后端）

## 后端启动
1. 进入后端目录：
   - d:\PJ\railway_platform\backend
2. 创建虚拟环境并安装依赖：
   - python -m venv .venv
   - .venv\Scripts\pip install -r requirements.txt
3. 启动服务：
   - .venv\Scripts\python app.py

默认后端地址为 http://localhost:4000

## 前端启动
1. 进入前端目录：
   - d:\PJ\railway_platform
2. 安装依赖并启动：
   - npm install
   - npm start

如需修改后端地址，请在前端设置环境变量 REACT_APP_API_BASE。

## OSM 文件放置位置
后端只读取并写回：
```
backend/data/osm
```
请将所有 .osm 文件放入该目录。

## 下载 OSM 数据
脚本位置：
```
backend/DownloadOsm.py
```
默认会下载到 backend/data/osm。
运行方式（手动执行）：
- .venv\Scripts\python DownloadOsm.py

## GitHub 上传必需文件建议
建议上传以下内容：
- backend/（后端代码与依赖文件）
- src/、public/（前端代码与静态资源）
- package.json、package-lock.json（如存在）
- requirements.txt

不建议上传大体积 OSM 数据，可只上传样例文件。

## 上传到 GitHub 的步骤
1. 在项目根目录初始化仓库：
   - git init
2. 添加文件并提交：
   - git add .
   - git commit -m "init railway_platform"
3. 关联远程仓库并推送：
   - git remote add origin <你的仓库地址>
   - git push -u origin main

