import { generateClient } from "aws-amplify/data";

// ponytail: untyped client — add schema type when Amplify generates it via `ampx generate`
export const client = generateClient();
