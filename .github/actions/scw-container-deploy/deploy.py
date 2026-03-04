#!/usr/bin/env python3
"""Deploy a container image to Scaleway Serverless Containers.

Fetches secrets from Scaleway Secret Manager and configures the container
before deploying.

Secret reference format (similar to Google Cloud Run):
  ENV_VAR=projects/{project_id}/secrets/{secret_id_or_name}
  ENV_VAR=projects/{project_id}/secrets/{secret_id_or_name}/versions/{version}

Secret names support path notation for secrets stored in folders:
  ENV_VAR=projects/{project_id}/secrets/{folder}/{secret_name}
  ENV_VAR=projects/{project_id}/secrets/{folder}/{secret_name}/versions/{version}
"""

import base64
import os
import re
import sys

UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)
SECRET_REF_RE = re.compile(
    r"^projects/([^/]+)/secrets/(.+?)(?:/versions/([^/]+))?$"
)


def parse_kv_pairs(text: str) -> dict[str, str]:
    """Parse KEY=VALUE pairs (one per line), skipping blank lines and comments."""
    result: dict[str, str] = {}
    if not text or not text.strip():
        return result
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" not in line:
            print(f"Warning: ignoring line with no '=': {line!r}", file=sys.stderr)
            continue
        key, _, value = line.partition("=")
        result[key.strip()] = value.strip()
    return result


def fetch_secret(secret_api, region: str, project_id: str, secret_ref: str) -> str:
    """Fetch a secret value from Scaleway Secret Manager.

    The secret_ref can reference a secret by UUID or name:
      - By UUID:  projects/{project_id}/secrets/{uuid}
      - By name:  projects/{project_id}/secrets/{name}
      - By path:  projects/{project_id}/secrets/{folder}/{name}

    An optional version suffix is supported:
      projects/{project_id}/secrets/{id_or_name}/versions/{version}
    """
    match = SECRET_REF_RE.match(secret_ref)
    if not match:
        raise ValueError(
            f"Invalid secret reference: {secret_ref!r}\n"
            "Expected: projects/{project_id}/secrets/{id_or_name}"
            " or .../versions/{version}"
        )

    ref_project_id, secret_path_or_id, version = match.groups()
    revision = version or "latest"

    if UUID_RE.match(secret_path_or_id):
        # Direct UUID lookup
        response = secret_api.access_secret_version(
            secret_id=secret_path_or_id,
            revision=revision,
            region=region,
        )
    else:
        # Name-based lookup, optionally with a folder path
        # e.g. "my-secret" → path="/", name="my-secret"
        #      "folder/my-secret" → path="/folder", name="my-secret"
        parts = secret_path_or_id.rsplit("/", 1)
        if len(parts) == 2:
            secret_path = f"/{parts[0]}"
            secret_name = parts[1]
        else:
            secret_path = "/"
            secret_name = secret_path_or_id

        response = secret_api.access_secret_version_by_path(
            secret_path=secret_path,
            secret_name=secret_name,
            revision=revision,
            region=region,
            project_id=ref_project_id,
        )

    # data is a base64-encoded string per the Scaleway API spec
    return base64.b64decode(response.data).decode("utf-8").rstrip("\n")


def main() -> int:
    container_id = os.environ.get("INPUT_CONTAINER_ID", "").strip()
    image_name = os.environ.get("INPUT_IMAGE_NAME", "").strip()
    region = os.environ.get("INPUT_REGION", "").strip()
    project_id = os.environ.get("INPUT_PROJECT_ID", "").strip()
    env_vars_raw = os.environ.get("INPUT_ENV_VARS", "")
    secrets_raw = os.environ.get("INPUT_SECRETS", "")

    for name, value in [
        ("container_id", container_id),
        ("image_name", image_name),
        ("region", region),
        ("project_id", project_id),
    ]:
        if not value:
            print(f"Error: {name} is required", file=sys.stderr)
            return 1

    from scaleway import Client
    from scaleway.container.v1beta1 import ContainerV1Beta1API
    from scaleway.container.v1beta1.types import Secret
    from scaleway.secret.v1beta1 import SecretV1Beta1API

    client = Client(
        access_key=os.environ.get("SCW_ACCESS_KEY"),
        secret_key=os.environ.get("SCW_SECRET_KEY"),
        default_project_id=project_id,
        default_region=region,
    )

    # Parse plain environment variables
    env_vars = parse_kv_pairs(env_vars_raw)

    # Parse secret references and fetch values from Secret Manager
    secret_refs = parse_kv_pairs(secrets_raw)
    secret_values: dict[str, str] = {}

    if secret_refs:
        secret_api = SecretV1Beta1API(client)
        for env_var_name, secret_ref in secret_refs.items():
            print(f"Fetching secret for {env_var_name} ← {secret_ref} ...")
            try:
                secret_values[env_var_name] = fetch_secret(
                    secret_api, region, project_id, secret_ref
                )
            except Exception as exc:
                print(
                    f"Error fetching secret for {env_var_name}: {exc}",
                    file=sys.stderr,
                )
                return 1

    container_api = ContainerV1Beta1API(client)

    secret_env_vars = [Secret(key=k, value=v) for k, v in secret_values.items()]

    print(f"Updating container {container_id!r} with image {image_name!r} ...")
    if env_vars:
        print(f"  {len(env_vars)} environment variable(s)")
    if secret_env_vars:
        print(f"  {len(secret_env_vars)} secret environment variable(s)")

    # Only include env_vars / secret_env_vars in the update kwargs when they are
    # explicitly provided. Omitting the keyword argument entirely avoids any risk
    # of the SDK serialising an empty value and accidentally wiping existing
    # variables on the container.
    update_kwargs: dict = dict(
        container_id=container_id,
        region=region,
        registry_image=image_name,
    )
    if env_vars:
        update_kwargs["environment_variables"] = env_vars
    if secret_env_vars:
        update_kwargs["secret_environment_variables"] = secret_env_vars

    container_api.update_container(**update_kwargs)

    print(f"Deploying container {container_id!r} ...")
    container_api.deploy_container(
        container_id=container_id,
        region=region,
    )

    print("Deployment triggered successfully!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
