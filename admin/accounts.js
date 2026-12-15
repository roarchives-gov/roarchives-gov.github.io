// Irish Observer-style account configuration for RoNationalArchives.
// 1) Set your GitHub repository owner/name below.
// 2) Generate a SHA-256 password hash using the helper page: password-hash.html
// 3) Replace CHANGE_WITH_SHA256_HASH with the generated 64-character hash.
// Passwords are checked in the browser in the same style as the IO site.
window.PLD_ADMIN_CONFIG = {
  repo: {
    owner: "YOUR_GITHUB_USERNAME_OR_ORG",
    name: "YOUR_REPOSITORY_NAME",
    branch: "main"
  },
  accounts: [
    {
      username: "rona.archives.admin",
      passwordHash: "38eb82a59d29f3298155383b5e9c576521e7e0c0de992806d79f8d958c557d81",
      role: "Administrator",
      disabled: false
    }
  ]
};
