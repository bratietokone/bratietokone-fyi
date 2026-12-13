# Third-party notices

## AstroWind

The visual/UI foundation of this project is adapted from AstroWind.

AstroWind: https://github.com/arthelokyo/astrowind

MIT License

Copyright (c) 2023 onWidget

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Fonts and icon collections

The site also uses the following separately licensed materials:

| Material | License | Upstream notice / license copy |
| --- | --- | --- |
| Inter (The Inter Project Authors) | SIL OFL 1.1 | [Inter-OFL-1.1.txt](public/licenses/Inter-OFL-1.1.txt) · [upstream](https://github.com/rsms/inter) |
| Tabler Icons (Paweł Kuna) | MIT | [Tabler-Icons-MIT.txt](public/licenses/Tabler-Icons-MIT.txt) · [upstream](https://github.com/tabler/tabler-icons) |
| Flat Color Icons (Icons8) | MIT option | [Flat-Color-Icons-LICENSE.txt](public/licenses/Flat-Color-Icons-LICENSE.txt) · [upstream](https://github.com/icons8/flat-color-icons) |

The icon collections are consumed through the corresponding Iconify JSON packages. The upstream Flat Color Icons notice offers a choice of MIT or Good Boy License; this project uses the MIT option. The standard MIT terms are reproduced with attribution for clarity.

The notices in [`public/licenses/`](public/licenses/) are included in the static build so the distributed fonts and icons retain their notices. The AstroWind MIT notice is also included. Other npm dependencies retain their own license terms and notices; see the lockfile and installed packages. The repository does not redistribute the full node_modules tree.

## Development-only browser testing

Playwright Test, Playwright and Playwright Core are development dependencies under Apache-2.0. They are not shipped as website assets. See the [upstream license](https://github.com/microsoft/playwright/blob/v1.66.0/LICENSE) and installed package notices. The downloaded browsers and their third-party components have their own licensing terms.
