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
    {
      name: "Learners",
      description:
        "Learners are users within your organization. You can create, view, and manage learners who can be assigned to course seats.",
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
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the course.",
            example: "5f9f1b3b4f3c4b001f3c4b00",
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
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the course.",
            example: "5f9f1b3b4f3c4b001f3c4b00",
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
                },
              },
            },
          },
          "400": {
            description: "Invalid request",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    {
                      $ref: "#/components/schemas/ValidationError",
                    },
                    {
                      type: "object",
                      properties: {
                        message: {
                          type: "string",
                          oneOf: [
                            { example: "Invalid course id" },
                            { example: "No available seats for course." },
                          ],
                        },
                      },
                      required: ["message"],
                    },
                  ],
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
          description: "Learner(s) to be assigned to seats",
          required: true,
          content: {
            "application/json": {
              schema: {
                oneOf: [
                  {
                    $ref: "#/components/schemas/Seat Create",
                  },
                  {
                    type: "array",
                    items: {
                      $ref: "#/components/schemas/Seat Create",
                    },
                    minItems: 1,
                  },
                ],
              },
            },
          },
        },
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the course.",
            example: "5f9f1b3b4f3c4b001f3c4b00",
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
            description: "Invalid course id or seat id",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Invalid course id or seat id",
                    },
                  },
                  required: ["message"],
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
            name: "id",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the course.",
            example: "5f9f1b3b4f3c4b001f3c4b00",
          },
          {
            name: "seatId",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the seat.",
            example: "5f9f1b3b4f3c4b001f3c4b01",
          },
        ],
      },
      put: {
        summary: "Update a seat",
        description: "Updates the metadata for a specific seat.",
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
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the course.",
            example: "5f9f1b3b4f3c4b001f3c4b00",
          },
          {
            name: "seatId",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the seat.",
            example: "5f9f1b3b4f3c4b001f3c4b01",
          },
        ],
        requestBody: {
          description: "Seat update data",
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  metadata: {
                    type: "object",
                    description: "Optional metadata for the seat",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated seat with metadata",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Seat",
                },
              },
            },
          },
          "400": {
            description: "Invalid course id or seat id",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    {
                      $ref: "#/components/schemas/ValidationError",
                    },
                    {
                      type: "object",
                      properties: {
                        message: {
                          type: "string",
                          example: "Invalid course id or seat id",
                        },
                      },
                      required: ["message"],
                    },
                  ],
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
                      example: "Invalid API credentials",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
          "404": {
            description: "Course or seat not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      oneOf: [
                        {
                          example:
                            "Course with id 5f9f1b3b4f3c4b001f3c4b00 not found",
                        },
                        {
                          example:
                            "Seat with id 5f9f1b3b4f3c4b001f3c4b01 not found",
                        },
                      ],
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
        },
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
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the course.",
            example: "5f9f1b3b4f3c4b001f3c4b00",
          },
          {
            name: "seatId",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the seat to unassign.",
            example: "5f9f1b3b4f3c4b001f3c4b01",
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
                      oneOf: [
                        { example: "Invalid course id or seat id" },
                        { example: "Seat is not assigned" },
                        { example: "Grace period has ended" },
                      ],
                    },
                  },
                  required: ["message"],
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
                      example: "Invalid API credentials",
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
                      example: "Invalid API credentials",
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
                $ref: "#/components/schemas/Learner Create",
              },
            },
          },
        },
        responses: {
          "200": {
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
                  oneOf: [
                    {
                      $ref: "#/components/schemas/ValidationError",
                    },
                    {
                      type: "object",
                      properties: {
                        message: {
                          type: "string",
                          oneOf: [
                            {
                              example:
                                "Learner with email john@example.com already exists",
                            },
                          ],
                        },
                      },
                      required: ["message"],
                    },
                  ],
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
                      example: "Invalid API credentials",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/learners/{id}": {
      get: {
        summary: "Get a single learner",
        description:
          "Retrieves a single learner by its id with associated course IDs.",
        tags: ["Learners"],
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
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the learner.",
          },
        ],
        responses: {
          "200": {
            description: "A single learner with course IDs",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Learner",
                },
              },
            },
          },
          "400": {
            description: "Invalid learner id",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Invalid learner id",
                    },
                  },
                  required: ["message"],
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
                      example: "Invalid API credentials",
                    },
                  },
                },
              },
            },
          },
          "404": {
            description: "Learner not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Learner with id 5f9f1b3b4f3c4b001f3c4b00 not found",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
        },
      },
      put: {
        summary: "Update a learner",
        description:
          "Updates an existing learner's information in the user's organization. You can update the learner's name, email, and metadata.",
        tags: ["Learners"],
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
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the learner to update.",
          },
        ],
        requestBody: {
          description: "Learner fields to be updated",
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/Learner Update",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Learner updated successfully",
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
                  oneOf: [
                    {
                      $ref: "#/components/schemas/ValidationError",
                    },
                    {
                      type: "object",
                      properties: {
                        message: {
                          type: "string",
                          example: "Invalid learner id",
                        },
                      },
                      required: ["message"],
                    },
                  ],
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
                      example: "Invalid API credentials",
                    },
                  },
                },
              },
            },
          },
          "404": {
            description: "Learner not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Learner with id 5f9f1b3b4f3c4b001f3c4b00 not found",
                    },
                  },
                  required: ["message"],
                },
              },
            },
          },
        },
      },
      delete: {
        summary: "Delete a learner",
        description:
          "Deletes a learner from the user's organization. Learners with assigned seats cannot be deleted.",
        tags: ["Learners"],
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
              pattern: "^[0-9a-f]{24}$",
            },
            description: "The unique identifier of the learner to delete.",
          },
        ],
        responses: {
          "200": {
            description: "Deleted learner",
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
                      oneOf: [
                        { example: "Invalid learner id" },
                        {
                          example:
                            "Learner with id 5f9f1b3b4f3c4b001f3c4b00 has active seats and cannot be deleted",
                        },
                      ],
                    },
                  },
                  required: ["message"],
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
                      example: "Invalid API credentials",
                    },
                  },
                },
              },
            },
          },
          "404": {
            description: "Learner not found",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Learner not found",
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
      Error: {
        type: "object",
        properties: {
          message: {
            type: "string",
            description: "Error message describing what went wrong",
          },
        },
        required: ["message"],
      },
      ValidationError: {
        type: "object",
        properties: {
          message: {
            type: "string",
            description: "General validation error message",
            example: "Invalid request body",
          },
          fields: {
            type: "object",
            description: "Field-specific validation errors",
            additionalProperties: {
              type: "string",
            },
            example: {
              email: "Please provide a valid email address",
              name: "Name is required and must be at least 2 characters",
              metadata: "Invalid metadata format",
            },
          },
        },
        required: ["message"],
      },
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
            oneOf: [
              {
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
                },
                required: ["id", "name", "email"],
              },
              {
                type: "null",
              },
            ],
          },
          assignedAt: {
            oneOf: [
              {
                type: "string",
                format: "date-time",
                example: "2021-01-01T00:00:00Z",
              },
              {
                type: "null",
              },
            ],
          },
        },
        required: ["id"],
      },
      "Seat Create": {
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
          seats: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: {
                  type: "string",
                  example: "5f9f1b3b4f3c4b001f3c4b00",
                },
                course: {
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
                  },
                },
                assignedAt: {
                  type: "string",
                  format: "date-time",
                  example: "2021-01-01T00:00:00Z",
                },
              },
            },
          },
          metadata: {
            type: "object",
            description:
              "Additional metadata associated with the learner, such as custom fields.",
          },
        },
        required: ["id", "name", "email"],
      },
      "Learner Create": {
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
        },
        required: ["name", "email"],
      },
      "Learner Update": {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "The name of the learner.",
          },
          email: {
            type: "string",
            format: "email",
            description:
              "The email address of the learner. Updating this email does not affect existing seat assignments.",
          },
          metadata: {
            type: "object",
            description:
              "Additional metadata associated with the learner, such as custom fields. Set a field to null to remove it.",
          },
        },
      },
    },
  },
};
