<<<<<<< HEAD
# LM4Krishi · Team TechCore

Open index.html in a browser. This site uses plain HTML, CSS and JavaScript. No build or package installation is required.

## Publish on GitHub Pages

1. Extract this archive. Upload the contents to the root of your GitHub repository, keeping the assets directory intact. The index.html file must be at the root of the publishing branch.
2. In the repository's Settings → Pages, choose Deploy from a branch and select main and /(root), or your chosen branch. Save.
3. Use the site address shown by GitHub Pages after deployment. All local URLs are relative so project subdirectories work.

## Personalise the site

Edit config.js in UTF-8. Keep the quotes around the values.

- Add each author’s GitHub username or full https://github.com/ profile URL. Until supplied, their link searches GitHub users by name.
- Set paper, code and dataset to enable optional resource links. Leave blank to hide.
- Fill in category, question and answer for the four samples. Bangla text is supported.
- Add a YouTube URL for video, or copy a video into assets and set video to "assets/demo.mp4".
- Edit index.html for the abstract, framework, methodology, figures and BibTeX. The citation is provisional. Replace it with the published citation when available. Confirm the framework diagram and the dataset size before publication.
- style.css controls layout and fonts. Bundled Roboto fonts are licensed under the SIL Open Font License in assets/OFL.txt.
- scores.js contains one array per model with rows ordered CoT, Few-shot, One-shot, Zero-shot. The CSV headers show the metric order. Values are multiplied by 100, including Spearman correlation. If you edit values, also update base.csv and fine.csv and the results summaries. Ministral-3-3B-Instruct-2512_scoresV3.csv was treated as fine-tuned as grouped in the supplied results.
=======
# LM4Krishi.github.io
>>>>>>> 26a36a96a04b794b647f5a3fc20d3466afc6b928
