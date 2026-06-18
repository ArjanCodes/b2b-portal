# B2B Sales Portal

This project is a web application that allows business customers to login, order courses, and fill seats that they bought. The application is fully self-service, so that we don’t deal directly anymore with B2B customers.

## Getting Started

First, install the dependencies:

```bash
pnpm install
```

Copy `.env.example` to `.env` and fill in the values (the app validates these on startup and won't run without them):

```bash
cp .env.example .env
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

The application is built with Next.js, Prisma, and MongoDB. The application is a monolithic application, with the frontend and backend in the same codebase. The frontend is built with React and Tailwind CSS. The application uses server components to fetch data from the database and server actions to mutate data in the database. Server actions are remote procedures that are called from the frontend to mutate data in the database. The `"use server"` directive is used to identify that the code should be run on the server. Client components are used to add interactivity and client-side state to the application. To denote that the code should be run on the client, the `"use client"` directive is used. See more about server components, client components and server actions [here](https://nextjs.org/docs/app/building-your-application/data-fetching).

A public API is created for users to interact with the application without the frontend. The API routes are rate limited to prevent abuse. Users need to authenticate with an API key to access the API. This API key can be generated in the organization settings.

## Technology Stack

- [Next.js](https://nextjs.org/): A React framework for building full-stack web applications.
- [Tailwind CSS](https://tailwindcss.com/): A utility-first CSS framework for rapidly building custom designs.
- [shadcn/ui](https://ui.shadcn.com): A collection of UI components for React.
- [React Hook Form](https://react-hook-form.com/): A performant, flexible and extensible forms library for React.
- [Prisma](https://www.prisma.io/): A modern database toolkit for TypeScript and Node.js.
- [MongoDB](https://www.mongodb.com/): A general purpose, document-based, distributed database built for modern application developers and for the cloud era.
- [Stripe](https://stripe.com/): A suite of payment APIs that powers commerce for online businesses of all sizes.
- [Scaleway Email Service](https://www.scaleway.com/en/email-service/): A scalable and reliable email service that provides a REST API for sending emails.
- [Scalar](https://docs.scalar.com/): An API reference platform that helps you build, manage, and distribute your API documentation.
- [GCP](https://cloud.google.com/): Google Cloud Platform, offered by Google, is a suite of cloud computing services that runs on the same infrastructure that Google uses internally for its end-user courses, such as Google Search, Gmail, file storage, and YouTube.
- [GitHub Actions](https://github.com/features/actions): Automate, customize, and execute your software development workflows right in your repository.
- [Knip](https://knip.dev/): A dev tool to find unused files, dependencies and exports in JavaScript and TypeScript projects.

## Features overview

This is a list of features that are implemented and planned to be implemented in the application:

- [x] Authentication
  - [x] Registration
  - [x] Login
  - [x] Two-factor Authentication
  - [x] Email Verification
  - [x] Password Reset
- [ ] Users
  - [x] Settings
  - [ ] RBAC
- [x] Learners
  - [x] List
  - [x] Add
  - [x] Edit
  - [x] Delete
- [ ] Organizations
  - [x] Settings
  - [x] API Credentials
  - [x] Seats
  - [x] Billing
  - [x] Members
    - [x] Invite
    - [x] Remove
    - [ ] Roles
  - [x] Billing History
- [x] Courses
  - [x] List
  - [x] Seats
    - [x] View
    - [x] Assign
    - [x] Unassign
  - [x] Order
- [x] Public API
  - [x] Rate Limiting
  - [x] Authentication
  - [x] API Key
  - [x] Revoke API Key
  - [x] Documentation
  - [ ] Routes
    - [ ] Courses
      - [x] List
      - [x] Get by ID
    - [x] Seats
      - [x] List
      - [x] Get by ID
      - [x] Assign
      - [x] Unassign
    - [ ] Orders

## Authentication

The application uses a email and password to authenticate users with an optional two-factor authentication. A session cookie is used to keep the user logged in, and session information is stored in the database. The login is throttled to prevent brute force attacks, and all authentication API routes are rate limited.

### Registration

The user can register with an email and password and an organization name. This is necessary to create an organization in the database. For the time being, the user will be automatically assigned the role of `admin` for their organization. In the future, we can add roles and permissions to the application, and allow the admin to assign roles to other users in their organization.

### Login

The user can login with their email and password.The email needs to be verified before the user can login. The user will receive an email with a code to verify their email address.

If the user has two-factor authentication enabled, they will need to enter a code from their authenticator app after they enter their password.

### Password Reset

If the user forgets their password, they can reset it by entering their email address. They will receive an email with a token to reset their password.

## Users

At the moment, the application only has a single type of user, the `admin`. In the future, we can add roles and permissions to the application, and allow the admin to assign roles to other users in their organization.

### Settings

The user can update their profile information, email address, password, and two-factor authentication settings.

## Organizations

The application is built for business customers, so the organization is the main entity in the application. The organization is created when the user registers. The organization can have multiple users, and in the future the users will have different roles and permissions.

### Settings

You can update the organization name and generate an API credentials to access the public API.
If you choose to generate API credentials, you will be given an APP ID and an API Key. You can use these credentials to access the public API. The API key is only shown once, so make sure to save it in a safe place. Otherwise, you will need to regenerate it. If you don't want to use the API anymore, you can revoke the API credentials by deleting them.

### Seats

On the organization level, you can display all seats that the organization has bought. You can see information about the seat, such as the course, the assigned person, and the expiration date.

### Billing

You can view the billing information, including the business name, billing email, tax id and billing address. This information will be collected from Stripe.

### Members

You can view all members of the organization, and you can add new members to the organization. For the time being, all invited members will be assigned with the role of `admin`. In the future, we can add roles and permissions to the application, and allow the admin to assign roles to other users in their organization.

## Important Information

- The application is not yet complete. The application is still in development, and some features are not yet implemented. The application is not yet ready for production use.

- Registration is disabled for the moment. Once we implement the course ordering feature, we will enable registration.

- The xlsx package on npm is deprecated. We use the xlsx package from the [official website](https://cdn.sheetjs.com/) instead.

## Useful Commands

- `pnpm dev`: Run the development server.
- `pnpm build`: Build the application for production.
- `pnpm start`: Start the production server.
- `pnpm db:generate`: Generate prisma types.
- `pnpm db:studio`: Open prisma studio.
- `pnpm dev:scripts`: Run development scripts.
- `pnpm dev:email`: Run React Email development server.
- `pnpm dev:knip`: Run Knip to find unused files and dependencies.
- `UNSET DATABASE_URL`: Clear the `DATABASE_URL` environment variable from the current shell. Useful for resetting Prisma to use the `.env` file.
