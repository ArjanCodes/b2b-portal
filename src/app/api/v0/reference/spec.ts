import { config } from "@/config";

export const spec = {
  openapi: "3.1.0",
  info: {
    title: "ArjanCodes Business API",
    description:
      "The ArjanCodes Business API provides access to a variety of resources for managing your organization's products and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
    version: "0.1.0",
    contact: {
      name: "ArjanCodes support",
      url: "https://arjancodes.com",
      email: "info@arjancodes.com",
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
      name: "Products",
      description:
        "Products are the courses or services offered by us. You can view the products available for your organization.",
    },
    {
      name: "Seats",
      description:
        "Seats are the number of available slots for a product. Here, you can manage seats for your organization.",
    },
  ],
  paths: {
    "/products": {
      get: {
        summary: "Get products",
        description:
          "Retrieves a list of products for the authenticated user's organization. Requires a valid session.",
        tags: ["Products"],
        security: [{}],
        responses: {
          "200": {
            description: "A list of products",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    products: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/Product",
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
    "/products/{productId}/seats": {
      get: {
        summary: "Get seats for a product",
        description:
          "Retrieves a list of seats for a given product ID within the user's organization. Requires user authentication and valid organization membership.",
        security: [
          {
            apiKey: [],
          },
        ],
        tags: ["Seats"],
        parameters: [
          {
            in: "path",
            name: "productId",
            required: true,
            schema: {
              type: "string",
            },
            description: "The unique identifier of the product.",
          },
          {
            name: "X-APP-ID",
            in: "header",
            $ref: "#/components/headers/X-APP-ID",
          },
        ],
        responses: {
          "200": {
            description: "A list of seats associated with the product.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    seats: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/Seat",
                      },
                    },
                  },
                },
              },
            },
          },
          "401": {
            description:
              "Unauthorized - The user is not authenticated or does not have access to the requested resource.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: "Unauthorized",
                    },
                  },
                },
              },
            },
          },
          "404": {
            description: "Not found - The specified product does not exist.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: " Products not found",
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        summary: "Assign seats to a product",
        description:
          "Assigns seats to a product for the authenticated user's organization. Requires a valid session and organization membership.",
        tags: ["Seats"],
        security: [
          {
            apiKey: [],
          },
        ],
        parameters: [
          {
            name: "productId",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
            description:
              "The unique identifier of the product to assign seats to.",
          },
          {
            name: "X-APP-ID",
            in: "header",
            $ref: "#/components/headers/X-APP-ID",
          },
        ],
        requestBody: {
          description: "Seat assignment details",
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "array",
                items: {
                  $ref: "#/components/schemas/AssignSeat",
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Seats successfully assigned",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    seats: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/Seat",
                      },
                    },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "Bad Request - Invalid request body or no available seats",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: "Invalid request body",
                    },
                  },
                },
              },
            },
          },
          "401": {
            description:
              "Unauthorized - User is not authenticated or does not have access to the organization",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: "Unauthorized",
                    },
                  },
                },
              },
            },
          },
          "404": {
            description: "Not Found - The specified product does not exist",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    error: {
                      type: "string",
                      example: "Product not found",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/products/{productId}/seats/{seatId}": {
      get: {
        summary: "Get a specific seat by ID",
        description:
          "Retrieves details of a specific seat by its ID for a given product within the user's organization. Requires user authentication.",
        tags: ["Seats"],
        security: [
          {
            apiKey: [],
          },
        ],
        parameters: [
          {
            name: "productId",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
            description: "The unique identifier of the product.",
          },
          {
            name: "seatId",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
            description: "The unique identifier of the seat.",
          },
          {
            name: "X-APP-ID",
            in: "header",
            $ref: "#/components/headers/X-APP-ID",
          },
        ],
        responses: {
          "200": {
            description: "Seat details retrieved successfully",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/Seat",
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
              "Not Found - The specified product or seat does not exist",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Product not found", // or "Seat not found"
                    },
                  },
                },
              },
            },
          },
        },
      },
      delete: {
        summary: "Unassign a seat",
        description:
          "Unassigns a seat from a user for a given product within the user's organization. Requires user authentication and checks for seat assignment duration.",
        tags: ["Seats"],
        security: [
          {
            apiKey: [],
          },
        ],
        parameters: [
          {
            name: "productId",
            in: "path",
            required: true,
            schema: {
              type: "string",
            },
            description: "The unique identifier of the product.",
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
          {
            name: "X-APP-ID",
            in: "header",
            $ref: "#/components/headers/X-APP-ID",
          },
        ],
        responses: {
          "200": {
            description: "Seat unassigned successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    unassignedSeat: {
                      $ref: "#/components/schemas/Seat",
                    },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "Bad Request - Seat is not assigned or cannot be unassigned after 24 hours",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example:
                        "Seat is not assigned or cannot unassign seat after 24 hours",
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
              "Not Found - The specified product or seat does not exist",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                      example: "Product not found", // or "Seat not found"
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
    schemas: {
      Product: {
        type: "object",
        description: "A product offered by the organization.",
        properties: {
          id: {
            type: "string",
            description: "The unique identifier of the product.",
          },
          name: {
            type: "string",
            description: "The name of the product.",
          },
          description: {
            type: "string",
            description: "A brief description of the product.",
          },
          price: {
            type: "object",
            properties: {
              amount: {
                type: "number",
                format: "int32",
                description: "The price of the product in cents.",
              },
              currency: {
                type: "string",
                description: "The currency code of the product price.",
                enum: ["USD", "EUR"],
              },
            },
          },
        },
      },
      Seat: {
        type: "object",
        description: "A seat assigned to a user for a product.",
        properties: {
          id: {
            type: "string",
            description: "The unique identifier of the seat.",
          },
          name: {
            type: "string",
            description: "The name of the user assigned to the seat.",
          },
          email: {
            type: "string",
            format: "email",
            description: "The email address of the user assigned to the seat.",
          },
          assignedAt: {
            type: "string",
            format: "date-time",
            description: "The timestamp when the seat was assigned.",
          },
        },
      },
      AssignSeat: {
        type: "object",
        description: "Details for assigning a seat to a user.",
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
    },
    headers: {
      "X-APP-ID": {
        description: "The application ID for authenticating requests.",
        required: true,
        schema: {
          type: "string",
        },
        example: "YOUR_APP_ID",
      },
    },
    securitySchemes: {
      apiKey: {
        type: "apiKey",
        in: "header",
        name: "X-API-Key",
      },
    },
  },
};
