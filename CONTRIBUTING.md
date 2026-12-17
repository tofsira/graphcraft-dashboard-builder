# Contributing

Bug reports, documentation improvements, and pull requests are welcome.

## Report a bug

Open a [GitHub issue](https://github.com/tofsira/graphcraft-dashboard-builder/issues/new) with steps to reproduce, what you expected, what happened, and your browser version. For import or chart bugs, include a small synthetic dataset that reproduces the problem.

## Submit a change

1. Follow the [local setup instructions](README.md#run-locally).
2. Make the change on a branch and try it in the browser. For dashboard changes, start with the sample dashboard and check the workflow you changed.
3. Run the same checks as CI.

   ```sh
   node scripts/check-data.ts
   npm run build
   ```

4. Open a pull request describing the change and how you verified it. Include a screenshot for visible UI changes.
