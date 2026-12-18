# Node.js 24 (LTS) ships OpenSSL 3.5 with ML-KEM for the post-quantum TLS key exchange; Node 22 support ends April 2027.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
COPY package.json server.js ./
COPY public ./public
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "require(process.env.TLS_CERT?'https':'http').get({host:'127.0.0.1',port:process.env.PORT,path:'/api/health',rejectUnauthorized:false},r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]
