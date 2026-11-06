# 内置 ffmpeg/ffprobe 5.1.6（避免运行时 Cannot find ffprobe / 静态包 HTTPS SIGSEGV）
FROM registry.cn-shenzhen.aliyuncs.com/polyv/npm-build:node20110-ffmpeg-5.1.6

# Create app directory
WORKDIR /data/cuplayer-mexico-server

# Bundle app source
COPY . .

# Install dependencies
RUN npm ci

# Creates a "dist" folder with the production build
RUN npm run build

# Set the environment to production
ENV NODE_ENV=$NODE_ENV
ENV NODE_LOG_DIR='/data/logs/cuplayer-mexico-server'

# 服务类型，有app(主进程)、worker(独立进程)
ENV NODE_SERVER_TYPE=$NODE_SERVER_TYPE

# Expose the port on which the app will run
EXPOSE 3015
EXPOSE 3016

# Start the server using the production build
# CMD ["npm", "run", "start:$NODE_SERVER_TYPE:prod"]
ENTRYPOINT ["sh", "-c", "npm run start:${NODE_SERVER_TYPE}:prod"]
