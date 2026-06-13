# # Base image
# FROM node:20

# # Create app directory
# WORKDIR /usr/src/app

# # A wildcard is used to ensure both package.json AND package-lock.json are copied
# COPY package*.json ./
# COPY yarn.lock ./

# # Install app dependencies
# RUN yarn install

# # Bundle app source
# COPY . .

# # Copy the .env and .env.development files
# COPY .env ./

# # prisma generate
# RUN npx prisma generate

# # Creates a "dist" folder with the production build
# # RUN yarn build

# # Expose the port on which the app will run
# EXPOSE 4000

# # Start the server using the production build
# # CMD ["yarn", "start:prod"]
# # Start the server in dev mode
# CMD ["yarn", "start:dev-swc"]


# ---------- BUILD STAGE ----------
FROM node:24-alpine AS builder

WORKDIR /usr/src/app

RUN corepack enable

COPY package.json yarn.lock ./

RUN yarn install --frozen-lockfile

COPY . .

# # prisma generate
RUN npx prisma migrate deploy 
RUN npx prisma generate
RUN yarn build


# ---------- PRODUCTION STAGE ----------
FROM node:24-alpine

WORKDIR /usr/src/app

RUN corepack enable

COPY package.json yarn.lock ./

RUN yarn install --production --frozen-lockfile

COPY --from=builder /app/dist ./dist

ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

# # Start the server using the production build
CMD ["yarn", "start:prod"]
# # Start the server in dev mode
# CMD ["yarn", "start:dev-swc"]