# Docker RDK

[![Build](https://github.com/anacierdem/rdk-docker/actions/workflows/release.yml/badge.svg?branch=master)](https://github.com/anacierdem/rdk-docker/actions/workflows/release.yml)

This is a wrapper for a docker container to make managing the realitydevkit (RDK) toolchain easier. It has the additional advantage that RDK toolchain and library can be installed on a per-project basis instead of managing system-wide installations.

> [!NOTE]
> I've started this project a few years before [devcontainers](https://containers.dev/) were a thing. The cli still works and provides minor additional functionality, but if you already have a containerized environment, I suggest giving devcontainers a try instead. It is doing a very similar thing. See the [template](https://github.com/anacierdem/rdk-template) to get up and running.

## Prerequisites

You should have [docker](https://www.docker.com/products/docker-desktop) (`>= 27.2.0`) and [git](https://git-scm.com/downloads) installed on your system.

## Installation

This is primarily a node.js script which is also packaged as an executable. You have a few options:

### installer

Download the [windows installer](https://github.com/anacierdem/rdk-docker/releases/latest) and run it. This option is currently only available on Windows.

<details>
  <summary>Detailed instructions</summary>

  - Download the Windows installer and run it
  - It can show a "Windows protected your PC" warning. Click "More info" and "Run anyway".
  - You should now be able to use the `rdk` on a command line or PowerShell.
  - To update it with a new version, download a newer installer and repeat the steps above.

</details>

### pre-built executable

Download the [pre-built executable](https://github.com/anacierdem/rdk-docker/releases/latest) for your system and put it somewhere on your PATH. It is discouraged to put it in your project folder.

<details>
  <summary>Windows instructions</summary>

  - Download Windows executable and copy it to `C:\bin`
  - Press `Windows + R` key combination and then enter `rundll32 sysdm.cpl,EditEnvironmentVariables`
  - In the `Environment Variables` window find the `Path` variable under `User variables for <your user name>`
  - Double click it and add a new entry as `C:\bin`
  - Restart your computer.
  - You should now be able to use the `rdk` on a command line or PowerShell.
  - To update it with a new version, just replace the file in `C:\bin`

</details>

<details>
  <summary>MacOS instructions</summary>

  - Download MacOS executable and copy it to `/usr/local/bin`
  - Right click it and choose `Open`.
  - It will show a warning, approve it by clicking `Open` again. You can close the newly opened terminal window.
  - You should now be able to use the `rdk` command.
  - To update it with a new version, replace the file in `/usr/local/bin` and repeat the other steps.

</details>

<details>
  <summary>Linux instructions</summary>

  - Download Linux executable and copy it to `~/.local/bin`, or somewhere convenient on your `PATH`.
  - Run `chmod u+x ~/.local/bin/rdk`
  - You should now be able to use the `rdk` command on new shell sessions.
  - To update it with a new version, replace the file and repeat the other steps.

</details>

### via NPM

Install [node.js](https://nodejs.org/en/download/) (`>= 24`) and install `rdk` as a global NPM package;

```bash
npm install -g realitydevkit
```

To update the tool to the latest, do `npm i -g rdk@latest`.

## Quick Guide

Navigate to the folder you want to initialize your project and invoke rdk;

```bash
rdk init
```

On first `init` an example project will be created, the container will be downloaded, started and latest rdk will get installed on it with all the example ROMs built. You can find all the example ROMs in the `rdk/examples` folder.

The container's `make` can be invoked on your current working directory via;

```bash
rdk make
```

Any additonal parameters are passed down to the actual make command. You can work on the files simultaneously with the docker container and any built artifacts will be available in project directory as it is mounted on the container.

To update the library and rebuild/install all the artifacts;

```bash
rdk update
```

In general, you can invoke rdk as follows;

    rdk [flags] <action>

Run `rdk help [action]` for more details on individual actions.

## Recipes

### Using a different rdk branch

Use the `--branch` flag to set up a custom rdk branch when initializing your project:

```bash
rdk init --branch preview
```

This will use the `preview` toolchain and code. This is an older practice but still supported in case there are different branches in the future.

### Switching to a different branch of rdk

On an already initialized project, switch the submodule to the desired branch:

```bash
git -C ./rdk checkout opengl
rdk install
```

If your changes are on a different remote, then you will need to manage your git remotes as usual. If you also want to update the remote tracking branch for the submodule, run:

```bash
git submodule set-branch -b preview rdk
```

This will update the branch on `.gitmodules` and if you commit that change, subsequent initializations will use the `opengl` branch by default.

### Testing changes on rdk

As rdk is an actively developed library, you may find yourself at a position where you want to change a few things on it and see how it works. In general, if you modify the files in `rdk` folder of your project, you can install that version to the docker container by simply running:

```bash
rdk install
```

This will update all the artifacts in your container and your new code will start linking against the new version when you re-build it via `rdk make`. The build system should pick up the change in the library and re-compile the dependent files.

When managing your changes to the library, you have a few options:

#### **Using `submodule` vendor strategy.**

To be able to share your project with the library change, you would need to push it somewhere public and make sure it is cloned properly by your contributors. This is not recommended for keeping track of your changes but is very useful if you plan to contribute it back to upstream. In the latter case, you can push your submodule branch to your fork and easily open a PR.

#### **Using `subtree` vendor strategy.**

To be able to share your project with the library change, you just commit your changes. This is very useful for keeping track of your changes specific to your project. On the other hand this is not recommended if you plan to contribute it back to upstream because you will need to make sure your rdk commits are isolated and do the juggling when pushing it somewhere via `git subtree push`.

## Working on this repository

> [!TIP]
> You can simply use [devcontainer](#development-configuration) support to get up an running quickly if your development environment supports it.

After cloning this repository on a system with node.js (or devcontainer) & docker, in this repository's root do;

```bash
npm install
```

This will install all necessary NPM dependencies. Now it is time to get the original rdk repository. (you can also clone this repository with `--recurse-submodules`)

```bash
git submodule update --init
```

Then run;

```bash
npm run rdk -- init
```

to download the pre-built toolchain image, start and initialize it.

Now you will be able to work on the files simultaneously with the docker container and any built binaries will be available in your workspace as it is mounted on the container.

> [!IMPORTANT]
> Keep in mind that `--` is necessary for actual arguments when using npm scripts.

To update the submodule and re-build everything;

```bash
npm run rdk -- update
```

### Local test bench

There is a very barebones rdk example in root `src` folder, called the test bench. You can build and clean it respectively with:

```bash
npm run rdk make -C ./src
npm run rdk make -C ./src clean
```

### Developing the tool itself

For a quick development loop it really helps linking the code in this repository as the global rdk installation. To do this, run;

```bash
npm link
```

in the root of the repository. Once you do this, running `rdk` will use the code here rather than the actual npm installation. Then you can test your changes in the rdk project here or elsewhere on your computer.

When you are happy with your changes, you can verify you conform to the coding standards via:

```bash
npm run format-check
npm run lint-check
```

You can auto-fix applicable errors by running `format` and `lint` scripts instead. Additionally, typescript is used as the type system. To be able to get away with transpiling the code during development, jsDoc flavor of types are used instead of inline ones. To check your types, run:

```bash
npm run tsc
```

To run the test suite:

```bash
npm run test
```

This repository uses [`semantic-release`](https://github.com/semantic-release/semantic-release) and manages releases from specially formatted commit messages. To simplify creating them you can use:

```bash
npm run cz
```

It will create a `semantic-release` compatible commit from your current staged changes.

### Devcontainer support

The repository provides a devcontainer configuration for supported IDEs. If you have docker and a compatible IDE, you can quickly start working on this project.
This has everything required to develop the tool itself. Just follow "Working on this repository" section inside the devcontainer.

<details>
  <summary>vscode instructions</summary>

  - Make sure you have the [Dev container extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers) installed and you fulfill its [requirements](https://code.visualstudio.com/docs/devcontainers/containers).
  - Open command palette and run `Dev Containers: Reopen in container`.
  - It will prepare the container and open it in the editor.
</details>

> [!NOTE]
> When working in this devcontainer on a Linux host, you can build and install the latest executable in `${HOME}/.local/bin` by running `npm run install-host` (in the container) to test it on your host.

## As an NPM dependency

You can install rdk as an NPM dependency by `npm install rdk --save` in order to use docker in your N64 projects. A `rdk` command similar to global installation is provided that can be used in your NPM scripts as follows;
```json
"scripts": {
    "prepare": "rdk init"
    "build": "rdk make",
    "clean": "rdk make clean"
}
```

## Funding

If this tool helped you, consider supporting its development by sponsoring it!

