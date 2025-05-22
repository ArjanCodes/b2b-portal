import { config } from "@/config";

export const spec = {
  openapi: "3.1.0",
  info: {
    title: "ArjanCodes Business API",
    description:
      "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
    version: "0.1.0",
    contact: {
      name: "ArjanCodes Business support",
      url: "https://arjancodes.com/teams",
      email: "support@arjancodes.com",
    },
  },
  servers: [
    {
      url: config.url + "/api/v0",
      description: "The production server",
    },
  ],
  tags: [
    {
      name: "Authentication",
      description: `To access the API, you need to retrieve your credentials at [ArjanCodes Business Dashboard](${config.url}).`,
    },
    {
      name: "Courses",
      description: "You can view the courses available for your organization.",
    },
    {
      name: "Seats",
      description:
        "Seats are the number of available slots for a course. Here, you can manage seats for your organization. This requires valid API credentials.",
    },
  ],

  security: [
    {
      appId: [],
      apiKey: [],
    },
  ],
  paths: {
    "/courses": {
      get: {
        summary: "Get courses",
        description: "Retrieves a list of available courses.",
        tags: ["Courses"],
        security: [{}],
        responses: {
          "200": {
            description: "A list of courses",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Course",
                  },
                },
              },
            },
          },
        },
      },
    },
    "/courses/{id}": {
      get: {
        summary: "Get a single course",
        description: "Retrieves a single course by its id.",
        tags: ["Courses"],
        security: [{}],
        parameters: [
          {
            schema: {
              type: "string",
            },
            in: "path",
            name: "id",
            required: true,
          },
        ],
        responses: {
          "200": {
            description: "A single course",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Course",
                },
              },
            },
          },
          "400": {
            description: "Invalid course id",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Invalid course id",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
          "404": {
            description: "Course not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Course with id 5f9f1b3b4f3c4b001f3c4b00 not found",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
        },
      },
    },
    "/courses/{id}/seats": {
      get: {
        summary: "Get seats for a course",
        description:
          "Retrieves a list of seats for a given course ID within the user's organization.",
        security: [
          {
            appId: [],
            apiKey: [],
          },
        ],
        responses: {
          "200": {
            description: "A list of seats",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Seat",
                  },
                },
              },
            },
          },
          "400": {
            description: "Invalid course id",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Invalid course id",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
          "404": {
            description: "Course not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Course with id 5f9f1b3b4f3c4b001f3c4b00 not found",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
        },
        tags: ["Seats"],

        parameters: [
          {
            schema: {
              type: "string",
            },
            in: "path",
            name: "id",
            required: true,
          },
        ],
      },
      post: {
        responses: {
          "200": {
            description: "Assigned seats",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Seat",
                  },
                  required: ["assignedSeats"],
                },
              },
            },
          },
          "400": {
            description: "Invalid request",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      examples: [
                        "No available seats for course.",
                        "All seats are already assigned.",
                        "Not enough available seats.",
                      ],
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Invalid API credentials",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
          "404": {
            description: "Course not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Course with id 5f9f1b3b4f3c4b001f3c4b00 not found",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
        },

        summary: "Assign seats",
        description: "Assigns seats to learners for a given course ID.",
        tags: ["Seats"],
        security: [
          {
            appId: [],
            apiKey: [],
          },
        ],
        requestBody: {
          description: "Learners to be assigned",
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "array",
                items: {
                  $ref: "#/components/schemas/SeatInput",
                },
              },
            },
          },
        },
        parameters: [
          {
            schema: {
              type: "string",
            },
            in: "path",
            name: "id",
            required: true,
          },
        ],
      },
    },
    "/courses/{id}/seats/{seatId}": {
      get: {
        responses: {
          "200": {
            description: "A single seat",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Seat",
                },
              },
            },
          },
          "400": {
            description: "Invalid seat id",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Invalid seat id",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Invalid API credentials",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
          "404": {
            description: "Seat not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Seat with id 5f9f1b3b4f3c4b001f3c4b00 not found",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
        },

        summary: "Get a single seat",
        description: "Retrieves a single seat by its id.",
        tags: ["Seats"],
        security: [
          {
            appId: [],
            apiKey: [],
          },
        ],
        parameters: [
          {
            schema: {
              type: "string",
            },
            in: "path",
            name: "id",
            required: true,
          },
          {
            schema: {
              type: "string",
            },
            in: "path",
            name: "seatId",
            required: true,
          },
        ],
      },
      delete: {
        summary: "Unassign a seat",
        description:
          "Unassigns a seat from a user for a given course within the user's organization. This action is only allowed within 24 hours of the seat being assigned.",
        tags: ["Seats"],
        security: [
          {
            appId: [],
            apiKey: [],
          },
        ],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
            description: "The unique identifier of the course.",
          },
          {
            name: "seatId",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
            description: "The unique identifier of the seat to unassign.",
          },
        ],
        responses: {
          "200": {
            description: "Unassigned seat",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Seat",
                },
              },
            },
          },
          "400": {
            description: "Invalid Request",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      examples: [
                        "Seat is not assigned",
                        "Cannot unassign seat after 24 hours",
                      ],
                    },
                  },
                },
              },
            },
          },
          "401": {
            description: "Unauthorized - User is not authenticated",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Unauthorized",
                    },
                  },
                },
              },
            },
          },
          "404": {
            description:
              "Not Found - The specified course or seat does not exist",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Course not found", // or "Seat not found"
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/learners": {
      get: {
        summary: "Get learners",
        description:
          "Retrieves a list of learners for the user's organization.",
        tags: ["Learners"],
        security: [
          {
            appId: [],
            apiKey: [],
          },
        ],
        responses: {
          "200": {
            description: "A list of learners",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/Learner",
                  },
                },
              },
            },
          },
          "401": {
            description: "Unauthorized - User is not authenticated",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Unauthorized",
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        summary: "Create a new learner",
        description: "Creates a new learner in the user's organization.",
        tags: ["Learners"],
        security: [
          {
            appId: [],
            apiKey: [],
          },
        ],
        requestBody: {
          description: "Learner to be created",
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/LearnerInput",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Learner created successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Learner",
                },
              },
            },
          },
          "400": {
            description: "Invalid request",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Invalid request. Please check the provided data.",
                    },
                  },
                },
              },
            },
          },
          "401": {
            description: "Unauthorized - User is not authenticated",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Unauthorized",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      appId: {
        type: "apiKey",
        in: "header",
        name: "X-APP-ID",
      },
      apiKey: {
        type: "apiKey",
        in: "header",
        name: "X-API-KEY",
      },
    },
    schemas: {
      Course: {
        type: "object",
        properties: {
          id: {
            type: "string",
            example: "5f9f1b3b4f3c4b001f3c4b00",
          },
          name: {
            type: "string",
            example: "Course Name",
          },
          description: {
            type: "string",
            example: "Course Description",
          },
          prices: {
            type: "array",
            items: {
              type: "object",
              properties: {
                amount: {
                  type: "number",
                  example: 31500,
                },
                currency: {
                  type: "string",
                  enum: ["USD", "EUR"],
                  example: "USD",
                },
              },
              required: ["amount", "currency"],
            },
          },
        },
        required: ["id", "name", "description", "prices"],
      },
      Seat: {
        type: "object",
        properties: {
          id: {
            type: "string",
            example: "5f9f1b3b4f3c4b001f3c4b00",
          },
          learner: {
            $ref: "#/components/schemas/Learner",
          },
          assignedAt: {
            type: "string",
            format: "date-time",
            example: "2021-01-01T00:00:00Z",
          },
        },
        required: ["id", "learner", "assignedAt"],
      },
      SeatInput: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "The name of the user to assign the seat to.",
          },
          email: {
            type: "string",
            format: "email",
            description: "The email address of the user to assign the seat to.",
          },
        },
        required: ["name", "email"],
      },
      Learner: {
        type: "object",
        properties: {
          id: {
            type: "string",
            example: "5f9f1b3b4f3c4b001f3c4b00",
          },
          name: {
            type: "string",
            example: "John Doe",
          },
          email: {
            type: "string",
            example: "info@example.com",
          },
          courses: {
            type: "array",
            items: {
              $ref: "#/components/schemas/Course",
            },
          },
        },
        required: ["id", "name", "email"],
      },
      LearnerInput: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "The name of the learner.",
          },
          email: {
            type: "string",
            format: "email",
            description: "The email address of the learner.",
          },
          courseIds: {
            type: "array",
            items: {
              type: "string",
              example: "5f9f1b3b4f3c4b001f3c4b00",
            },
            description:
              "The list of course IDs the learner is enrolled in. This is optional.",
          },
        },
        required: ["name", "email"],
      },
    },
  },
};
