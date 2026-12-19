# Security Policy

## Supported versions

Only the latest version on `master`, which is what [codepiler.in](https://codepiler.in) runs, receives security fixes. For the [`codepiler` npm package](https://www.npmjs.com/package/codepiler), fixes go into its latest version.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report it privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Include:

- what the issue is and where it is (file, feature or URL)
- steps to reproduce, or a proof of concept
- the impact you expect, e.g. code from an imported project leaving the browser

You can expect a first reply within a week. Once a fix is released, you will be credited in the advisory unless you prefer not to be.

## Scope

CodePiler runs entirely in the browser: imported files are not uploaded anywhere. The npm package, in `packages/codepiler`, is covered too, and reports about it go to the same place: it reads only the files it is pointed at and sends nothing, except requests to GitHub for a GitHub link. Of particular interest are issues that could leak imported code or secrets, script injection through file names or file contents, and problems in the GitHub import.
