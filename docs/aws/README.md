# Personal AWS setup for Syrian Sephardi audio

Check the personal account ID in the AWS console before making changes. The Worker uses the Hala neural voice in US East (N. Virginia). The browser generates the pronunciation locally. The AWS CLI and its default profile play no part in the application.

## Use a dedicated IAM user

1. In the personal AWS account, use an existing dedicated IAM user or create one under **IAM → Users**. Leave console access off.
2. Under **Permissions**, attach [the Polly permissions policy](polly-permissions.json) to that user. If it is already attached, no further policy is needed. Check that the user has no unrelated access through groups or other policies.
3. Use the user's existing access key pair or create one under **Security credentials** for an application running outside AWS. Keep the secret private. Never use a root key.

The policy grants only `polly:SynthesizeSpeech` through the `us-east-1` endpoint. The asterisk under Resource is required for [synthesis without an Amazon-hosted lexicon](https://docs.aws.amazon.com/polly/latest/dg/security_iam_id-based-policy-examples.html). The Worker selects Hala. No S3, Amazon lexicon management, voice listing, or Cloudflare permissions are needed in AWS.

## Configure Cloudflare

Go to [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) and select **hebrew-transliterator → Settings → Variables and Secrets → Add**. Save the two entries using **Deploy**. This updates the deployed Worker's bindings. Publishing new application code is a separate step.

| Binding name | Cloudflare type | Value |
| --- | --- | --- |
| `AWS_POLLY_ACCESS_KEY_ID` | Text or Secret | Access key ID of the personal IAM user |
| `AWS_POLLY_SECRET_ACCESS_KEY` | Secret | Secret access key created with that ID |

Leave `AWS_POLLY_ROLE_ARN` unset for direct access. Keep credentials out of the repository, browser code, build variables and chat. Existing recordings for other styles continue to use Azure.

## Optional role configuration

To use a role, give the dedicated user no direct Polly permissions. Create the role in the same account with [the trust policy](polly-trust.example.json), replacing the example ARN with the user's actual ARN. Attach [the permissions policy](polly-permissions.json) to the role. Set a third Worker secret, `AWS_POLLY_ROLE_ARN`, to the role ARN. The Worker requests a 15-minute [AWS STS session](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html) for each uncached recording. A blank, malformed or denied role blocks synthesis. The Worker never retries failed role access with the user's direct credentials.

## Verify the first personal recording

After the application is published, choose Syrian Sephardi and import Psalms 118:1. Confirm that the words *lo-ʿolám ḥasdó* are audible with Listen and in a downloaded MP3. Check the new R2 object's metadata for Hala, the reference and the Syrian rules version. After refreshing, the same unchanged Sefaria passage should reuse that MP3. A new role session or synthesis should be unnecessary on that cache hit.

To rotate the key, issue a second key for the same user, replace both key secrets together, verify a fresh recording, and deactivate the old key before deleting it. To stop new synthesis, disable the dedicated key. [Polly pricing](https://aws.amazon.com/polly/pricing/) depends on usage and account credits.
