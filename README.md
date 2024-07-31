# B2B Sales Portal

This project is a web application that allows business customers to login, order courses, and fill seats that they bought. The application is fully self-service, so that we don’t deal directly anymore with B2B customers.

## Getting Started

First, run install the dependencies:

```bash
pnpm install
```

Generate prisma types:

```bash
pnpm db:generate
```

Then, run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## General Architecture

The application is built with Next.js, Prisma, and MongoDB. The application is a monolithic application, with the frontend and backend in the same codebase. The frontend is built with React and Tailwind CSS. The application uses server components to fetch data from the database and server actions to mutate data in the database. Server actions are remote procedures that are called from the frontend to mutate data in the database. The `"use server"` directive is used to identify that the code should be run on the server.

A public API will created for users to interact with the application without the frontend. The API routes are rate limited to prevent abuse. Users need to authenticate with an API key to access the API.

## Authentication

The application uses Lucia for authentication. It uses a email and password to authenticate users with an optional two-factor authentication. A session cookie is used to keep the user logged in, and session information is stored in the database. The login is throttled to prevent brute force attacks, and all authentication API routes are rate limited.

### Registration

The user can register with an email and password and an organization name. This is necessary to create an organization in the database. For the time being, the user will be automatically assigned the role of `admin` for their organization. In the future, we can add roles and permissions to the application, and allow the admin to assign roles to other users in their organization.

### Login

The user can login with their email and password.The email needs to be verified before the user can login. The user will receive an email with a code to verify their email address.

If the user has two-factor authentication enabled, they will need to enter a code from their authenticator app after they enter their password.

### Forgot Password

If the user forgets their password, they can reset it by entering their email address. They will receive an email with a token to reset their password.

## Important Information

- The application is not yet complete. The application is still in development, and some features are not yet implemented. The application is not yet ready for production use.

- Registration is disabled for the moment. Once we implement the product ordering feature, we will enable registration.

- The xlsx package on npm is deprecated. We use the xlsx package from the [official website](https://cdn.sheetjs.com/) instead.
