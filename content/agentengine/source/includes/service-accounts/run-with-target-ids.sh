agentengine deploy --build --service-account ci-deploy \
  --org-id "$ORG_ID" --project-id "$PROJECT_ID" \
  --workspace-id "$WORKSPACE_ID"

agentengine invoke "hello" --service-account "$INVOKE_CLIENT_ID" \
  --org-id "$ORG_ID" --project-id "$PROJECT_ID" \
  --workspace-id "$WORKSPACE_ID"
