// The module 'vscode' contains the VS Code extensibility API

// import { tmpdir } from 'os';

// Import the module and reference it with the alias vscode in your code below
var vscode = require('vscode');
var child_process = require('child_process');
const fs = require('fs');
// const fsextra = require('fs-extra');
const path = require('path');
const ProgShow = require('./prog_show');
const BanqueExoShow = require('./banque_exo_show');
const BanqueSearchViewProvider = require('./views/banqueSearchViewProvider');
const { registerProgrammeTreeCommands } = require('./commands/programmeTreeCommands');
const { registerBanqueTreeCommands } = require('./commands/banqueTreeCommands');
const { registerBanqueItemCommands } = require('./commands/banqueItemCommands');
// const GetTypeExo = BanqueExoShow.GetTypeExo;
// const pdfjsLib = require('pdfjs-dist');
// const pdfWriter = require('pdfwriter');

// set the boolean variables to change icon when uploading programme de colle
vscode.commands.executeCommand('setContext', 'static', true);

// AUXILIARY FUNCTIONS //

// find all subdirectories, WHATEVER THE DEPTH, within directory basePath, which are called dirName
// function findDirectories(basePath, dirName) {
//     let results = [];
//     const items = fs.readdirSync(basePath, { withFileTypes: true });

//     for (const item of items) {
//         if (item.isDirectory()) {
// 			var fullPath = basePath + item.name + '/';
//             // var fullPath = path.join(basePath, item.name);
// 			if (item.name.includes(dirName)) {
// 				results.push(fullPath);
// 			}
//             results = results.concat(findDirectories(fullPath, dirName));
	


//         }
//     }

//     return results;
// }

// AUXILIARY FUNCTIONS //

// find all subdirectories, WHATEVER THE DEPTH, within directory basePath that are called dirName
// function findDirectories(basePath, dirName) {
//     let results = [];
//     const items = fs.readdirSync(basePath, { withFileTypes: true });

//     for (const item of items) {
//         if (item.isDirectory()) {
// 			var fullPath = basePath + item.name + '/';
// 			if (item.name.includes(dirName)) {
// 				results.push(fullPath);
// 			}
//             results = results.concat(findDirectories(fullPath, dirName));
//         }
//     }

//     return results;
// }

// synchronous function to compile latex document
function compileLatex(filePath, outputDirectory = `${__dirname}/tmp`) {
	// define default recipe
	const recipe = `pdflatex -interaction=nonstopmode -shell-escape -output-directory ${outputDirectory}`;
	// compile the latex document synchronously
	child_process.execSync(`${recipe} ${filePath}`);
}

// function viewPdf(filePath, options = { viewColumn: vscode.ViewColumn.Two }) {
// 	// open the pdf file in vscode
// 	vscode.commands.executeCommand('vscode.open', vscode.Uri.file(filePath), options);
// }

// synchronous function to copy one pdf into several copies of itself 
function copyPdf(filePath, copies = 1) {
	for (let i = 0; i < copies; i++) {
		// copy filePath into filePath_copy_i.pdf
		fs.copyFileSync(filePath, `${filePath}_copy_${i}.pdf`);
	}
	child_process.execSync(`pdftk ${filePath}_copy_*.pdf cat output ${filePath}`);
	// remove auxiliary pdf files
	for (let i = 0; i < copies; i++) {
		fs.unlinkSync(`${filePath}_copy_${i}.pdf`);
	}
} 

// asynchronous function to find the flash drive
async function findFlashDrive() {
    try {
		const files = await fs.promises.readdir('/media/eb/');
		for (const name of files) {
			const fullPath = path.join('/media/eb/', name);
			const stats = await fs.promises.lstat(fullPath);
			if (stats.isDirectory()) {
				return fullPath;
			}
		}
		// }
    } catch (error) {
        console.error('Error reading /media/ directory:', error);
    }
    return undefined;
}


// Function to get the next Monday date for the programme de colle
// function getNextMonday() {
// 	const today = new Date();
// 	const nextMonday = new Date(today.getTime() + ((7 - today.getDay()) % 7 +1) * 24 * 60 * 60 * 1000);
// 	const year = nextMonday.getFullYear();
// 	const month = String(nextMonday.getMonth() + 1).padStart(2, '0');
// 	var day = String(nextMonday.getDate()).padStart(2, '0');
// 	if (day.startsWith('0')) {
// 		var daynumber = day.substring(1);
// 	}
// 	else {
// 		var daynumber = day;
// 	}
// 	const dayOfWeek = nextMonday.toLocaleDateString('fr', { weekday: 'long' });
// 	const monthName = nextMonday.toLocaleDateString('fr', { month: 'long' });
// 	return [`${year}_${month}_${day}`,`"${dayOfWeek} ${daynumber} ${monthName} ${year}"`];
// };

// ------------------------------ //

// Helper function to count search results
function countSearchResults(results) {
	let totalExercises = 0;
	let chapterCount = 0;

	results.forEach(theme => {
		if (theme.children) {
			theme.children.forEach(chapter => {
				chapterCount++;
				if (chapter.children) {
					totalExercises += chapter.children.length;
				}
			});
		}
	});

	return {
		exercises: totalExercises,
		chapters: chapterCount,
		themes: results.length
	};
}

/**
 * @param {vscode.ExtensionContext} context
*/
function activate(context) {
	// Use the console to output diagnostic information (console.log) and errors (console.error)
	console.log('Congratulations, your extension "show-programme-colle" is now active!');

	const outputChannel = vscode.window.createOutputChannel('programme-de-colle');
	context.subscriptions.push(outputChannel);

	// remove all files in /tmp directory
	// fs.readdir(__dirname + '/tmp', (err, files) => {
	// 	if (err) throw err;
	// 	for (const file of files) {
	// 		fs.unlink(path.join(__dirname + '/tmp', file), err => {
	// 			if (err) throw err;
	// 		});
	// 	}
	// });
	
	// get the user setting variables
	const collePath = vscode.workspace.getConfiguration('programme-colle').get('collePath');
	const publicCollePath = vscode.workspace.getConfiguration('programme-colle').get('publicCollePath');
	const styPath = vscode.workspace.getConfiguration('programme-colle').get('styPath');
	const pythonCommand = vscode.workspace.getConfiguration('programme-colle').get('pythonCommand');
	const programmeBalise = vscode.workspace.getConfiguration('programme-colle').get('programmeBalise');
	const exoenvi = vscode.workspace.getConfiguration('banque-exercices').get('exerciceEnvironment');
	const explorerCommand = vscode.workspace.getConfiguration('banque-exercices').get('explorerCommand');
	const cpgePath = vscode.workspace.getConfiguration('programme-colle').get('cpgePath');
	const mdPath = vscode.workspace.getConfiguration('programme-colle').get('mdPath');
	let texPath = vscode.workspace.getConfiguration('mathpix-pdf').get('texPath');
	if (!texPath || texPath === '/home/eb/qftrules.github.io/assets/CPGE/Exercices/Recueil/' || !fs.existsSync(texPath)) {
		texPath = '/home/eb/CPGE/Exercices/Recueil/';
	}
	// const mathpixCommand = vscode.workspace.getConfiguration('mathpix-pdf').get('mpxCommand');
	// const texPath = vscode.workspace.getConfiguration('mathpix-pdf').get('texPath');
	// const texArchives = vscode.workspace.getConfiguration('mathpix-pdf').get('texArchives');
	
	
	// Banque item commands are now registered in ./commands/banqueItemCommands.js

	
	//  SUGGESTIONS commands
	let go = vscode.commands.registerCommand('suggestions.go', function () {
		// open an exercise listed in the file /tmp/exercices-sans-difficulte.txt

		// Read the contents of the file
		const exercice_liste = __dirname + '/tmp/exercices-sans-difficulte.txt';
		// let fileContent;
		var fileContent = fs.readFileSync(exercice_liste, 'utf8');
		// try {
		// } catch (error) {
		// 	if (error.code === 'ENOENT') {
		// 		// File does not exist, create it
		// 		fs.writeFileSync(exercice_liste, '', 'utf8');
		// 		fileContent = '';
		// 	} else {
		// 		// Other error occurred, handle it accordingly
		// 		console.error(error);
		// 	}
		// }

		// vscode.window.showInformationMessage('Ouverture de ' + exercice_liste);
		const lines = fileContent.split('\n');
		var [filePath, exo] = lines[0].split(':');
		var exo = exo.toString().trim();
		exo = `{${exo}}`;

		var editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.workspace.onDidOpenTextDocument(() => {});
		}

		// vscode.window.showInformationMessage('Ouverture de ' + filePath, exo);
		// open the latex document in vscode
		// if (filePath !== vscode.window.activeTextEditor.document.uri.fsPath) {
		vscode.commands.executeCommand('vscode.open', vscode.Uri.file(filePath));
			// Your code here
					// search for the exo in the file
		
		let document = editor.document;
		var text = document.getText();
		var position = text.indexOf(exo);
		if (position !== -1) {
			var startPosition = document.positionAt(position);
			var endPosition = document.positionAt(position + exo.length);
			var range = new vscode.Range(startPosition, endPosition);
			editor.selection = new vscode.Selection(range.start, range.end);
			editor.revealRange(range, vscode.TextEditorRevealType.AtTop);
		} else {
			// vscode.window.showInformationMessage('String not found');
		}
		// refresh list of exercises without difficulty, does not work
		// new BanqueExoShow();
	}
	)

	// -----------------------------------
	// FLASH COMMANDS //
	// -----------------------------------

	let colle_qcours = vscode.commands.registerCommand('flash.colle_qcours', function () {
		// apply build_colle.py to latex document
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}
		// get the file and folder paths
		const filePath = editor.document.fileName;
		const folderPath = path.dirname(filePath);

		// find file in folder that starts with " programme- " and ends with ".pdf"
		let programmeFile = fs.readdirSync(folderPath).find(file => file.startsWith("programme-") && file.endsWith(".pdf"));

		vscode.window.showInformationMessage('Fichier programme de colle trouvé : ' + programmeFile);
		// generate the questions de cours using build_colle.py
		vscode.window.showInformationMessage('Génération des questions de cours pour ' + filePath + '...');
		child_process.execSync(pythonCommand + ` ${__dirname}/scripts/build_colle.py ` + programmeFile + ' ' + filePath, { cwd: folderPath });

		// reload the LATEX document in the editor
		vscode.commands.executeCommand('vscode.open', vscode.Uri.file(filePath), { viewColumn: vscode.ViewColumn.One });

		// show success message
		vscode.window.showInformationMessage('Questions de cours générées avec succès.');
	})

	// commande pour créer markdown document associé à un fichier latex ouvert dans l'éditeur
	vscode.commands.registerCommand('flash.md', function () {
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}
		// get the file path
		const filePath = editor.document.fileName;
		// apply compile-md.py to the file path to create the md file
		const mdname = child_process.execSync(pythonCommand + ` /home/eb/CPGE/compile-md.py ` + filePath).toString().trim();
		vscode.window.showInformationMessage('Markdown généré : ' + mdname);
		// open the md file in vscode
		vscode.commands.executeCommand('vscode.open', vscode.Uri.file(mdname), { viewColumn: vscode.ViewColumn.Two });
	});
	
	// PROGRAMME DE COLLE commands

	// commande pour téléverser le programme de colle sur le cahier de prépa depuis title view : programme de colle
	// let upload = vscode.commands.registerCommand('programme.upload', function () {

	// 	// change icon
	// 	vscode.commands.executeCommand('setContext', 'static', false);

	// 	const nextTuesdayDate = getNextMonday()[0];
	// 	const week = getNextMonday()[1];

	// 	let programme_colle_file = nextTuesdayDate + '_PC_Phy_colle.pdf';
	// 	child_process.execSync(pythonCommand + ' ' + __dirname + '/upload_programme_colle.py ' + collePath + ' ' + programme_colle_file + ' ' + week);
	// 	vscode.window.showInformationMessage(programme_colle_file  + ' téléversé avec succès');

	// 	// change icon
	// 	vscode.commands.executeCommand('setContext', 'static', true);
	// });

	// Programme tree commands are now registered in ./commands/programmeTreeCommands.js

	// commande pour compiler bilan-DS.sh à partir d'un fichier .ods ouvert dans l'éditeur
	let compile_bilan_DS = vscode.commands.registerCommand('flash.compile_bilan_DS', function () {
		// get the active text editor
		let editor = vscode.window.tabGroups.activeTabGroup.activeTab.input;
		if (!editor) {
			return;
		}
		// get the file path
		const ods = editor.uri.fsPath;
		// const ods = editor.document.fileName;
		//  show message
		vscode.window.showInformationMessage('Compilation du bilan de ' + ods + '...');
		// vscode.window.showInformationMessage('bash ' + __dirname + '/scripts/build-bilanDS.sh ' + ods + ' ' + __dirname);
		const bilanDS = child_process.execSync('bash ' + __dirname + '/scripts/build-bilanDS.sh ' + ods + ' ' + __dirname).toString();
		// child_process.execSync('bash ' + __dirname + '/scripts/build-bilanDS.sh ' + ods + ' ' + __dirname, (error, stdout, stderr) => {
		// 	if (error) {
		// 		// Display an error message if the bash program encounters an error
		// 		vscode.window.showErrorMessage(`Error: ${error.message} | ${stderr}`);
		// 		return;
		// 	}
			// Continue with the following lines of code
			// ...
		vscode.window.showInformationMessage(ods + ' compilé avec succès');
		// get first substring of ods before _ underscore
		// const bilanDS = ods.substring(0, ods.indexOf('_')) + '_bilanDS.pdf';
		// open file bilanDS.pdf in vscode on right panel
		vscode.commands.executeCommand('vscode.open', vscode.Uri.file(bilanDS), { viewColumn: vscode.ViewColumn.Two });
		// });
	});


	// commande pour compiler et téléverser le programme de colle depuis title view : programme de colle
	// let build = vscode.commands.registerCommand('programme.build', function () {
	// 	vscode.commands.executeCommand('programme.compile');
	// 	vscode.commands.executeCommand('programme.upload');
	// });

	const programme_colle = new ProgShow();
	registerProgrammeTreeCommands(context, {
		programmeBalise,
		collePath,
		publicCollePath,
		styPath,
		pythonCommand,
		cpgePath,
		mdPath,
		programmeProvider: programme_colle,
	});

	let suggestions_refresh = vscode.commands.registerCommand('suggestions.refresh', () => {
		vscode.commands.executeCommand('banque.refresh');
	});

	// register provider once; subsequent refreshes update this instance
	vscode.window.registerTreeDataProvider('programme-colle', programme_colle);


	// command to send file in the editor to the flash drive
	let send = vscode.commands.registerCommand('flash.send', function () {
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		var filePath = editor.document.fileName;
		const pdfFilePath = filePath.replace(/\.[^/.]+$/, ".pdf");
		const pdfFilePath_soluce = filePath.replace(/\.[^/.]+$/, "_soluce.pdf");
		const pdfFilePath_soluce_only = filePath.replace(/\.[^/.]+$/, "_soluce_only.pdf");
		const pdfFilePath_bilan = filePath.substring(0, filePath.indexOf('_')) + '_bilan.pdf';
		const pdfFilePath_fiche = filePath.replace(/\.[^/.]+$/, "_fiche.pdf");

		// find any folder in /media/ that could match a USB flash drive - replaces variable "flashDrive" defined in settings.json
		findFlashDrive().then(flashDrive => {
			console.log('Flash Drive:', flashDrive);
			// find the print subdirectory in directory flashDrive

			// add / character if not present at the end of the string
			const printDirectory = path.join(flashDrive, 'print');
			// check if the print directory exists
			if (!fs.existsSync(printDirectory)) {
				// send error message
				vscode.window.showErrorMessage(`No print directory found in ${flashDrive}`);
				return;
			}

			// copy the file to the flash drive with the new file extension
			const fileName = path.basename(pdfFilePath);
			const destinationPath = path.join(printDirectory, fileName);
			fs.copyFileSync(pdfFilePath, destinationPath);
			// show information message
			vscode.window.showInformationMessage(`${fileName} copied to ${printDirectory}`);

			// check if the fiche colle exists
			if (fs.existsSync(pdfFilePath_fiche)) {
				// copy the fiche file to the flash drive with the new file extension
				const ficheFileName = path.basename(pdfFilePath_fiche);
				const ficheDestinationPath = path.join(printDirectory, ficheFileName);
				fs.copyFileSync(pdfFilePath_fiche, ficheDestinationPath);
				// show information message
				vscode.window.showInformationMessage(`${ficheFileName} copied to ${printDirectory}`);
			}

			// check if the soluce file exists
			if (fs.existsSync(pdfFilePath_soluce)) {
				// copy the soluce file to the flash drive with the new file extension
				const soluceFileName = path.basename(pdfFilePath_soluce);
				const soluceDestinationPath = path.join(printDirectory, soluceFileName);
				fs.copyFileSync(pdfFilePath_soluce, soluceDestinationPath);
				// show information message
				vscode.window.showInformationMessage(`${soluceFileName} copied to ${printDirectory}`);
			}
			
			// check if the soluce_only file exists
			if (fs.existsSync(pdfFilePath_soluce_only)) {
				// copy the soluce_only file to the flash drive with the new file extension
				const soluce_onlyFileName = path.basename(pdfFilePath_soluce_only);
				const soluce_onlyDestinationPath = path.join(printDirectory, soluce_onlyFileName);
				fs.copyFileSync(pdfFilePath_soluce_only, soluce_onlyDestinationPath);
				// show information message
				vscode.window.showInformationMessage(`${soluce_onlyFileName} copied to ${printDirectory}`);
			}

			// check if the bilan DS file exists
			if (fs.existsSync(pdfFilePath_bilan)) {
				// copy the bilan file to the flash drive with the new file extension
				const bilanFileName = path.basename(pdfFilePath_bilan);
				const bilanDestinationPath = path.join(printDirectory, bilanFileName);
				fs.copyFileSync(pdfFilePath_bilan, bilanDestinationPath);
				// show information message
				vscode.window.showInformationMessage(`${bilanFileName} copied to ${printDirectory}`);
			}
		});
	});

	// BANQUE D'EXERCICES COMMANDS //
	// -----------------------------------

	const banqueProvider = new BanqueExoShow();
	BanqueExoShow.outputChannel = outputChannel;

	// Register TreeView for banque-exercices (native tree with all functionality)
	const banqueTreeView = vscode.window.createTreeView('banque-exercices', { treeDataProvider: banqueProvider });
	banqueProvider.treeView = banqueTreeView;

	// Register WebView provider for search bar only
	const banqueSearchViewProvider = new BanqueSearchViewProvider(banqueProvider);
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider('banque-search', banqueSearchViewProvider)
	);

	let banque_sort = vscode.commands.registerCommand('banque.sort', async function () {
		const modes = [
			{ label: 'Ordre du fichier', value: 'file' },
			{ label: 'Ordre alphabétique', value: 'alpha' },
			{ label: 'Ordre par type', value: 'type' },
			{ label: 'Ordre par difficulté', value: 'difficulty' }
		];
		const choice = await vscode.window.showQuickPick(modes, { placeHolder: 'Sélectionner un tri' });
		if (choice) {
			BanqueExoShow.sortMode = choice.value;
			vscode.commands.executeCommand('banque.refresh');
		}
	});

	let banque_search = vscode.commands.registerCommand('banque.search', async function () {
		const query = await vscode.window.showInputBox({
			placeHolder: 'Entrer un terme de recherche (vide pour tout afficher)...',
			prompt: 'Rechercher les exercices'
		});

		// If user cancelled (undefined), do nothing
		if (query === undefined) {
			return;
		}

		// Always clear first to ensure fresh results
		banqueProvider.clearSearchResults();

		if (query.trim() === '') {
			// Clear search and collapse tree
			BanqueExoShow.log('[SEARCH] Search cleared');
			vscode.commands.executeCommand('banque.refresh');
			// Collapse the tree after clearing
			vscode.commands.executeCommand('list.collapseAll');
		} else {
			// Perform search
			const results = banqueProvider.searchExercises(query);
			if (results.length === 0) {
				vscode.window.showWarningMessage(`Aucun exercice trouvé pour: "${query}"`);
				banqueProvider.setSearchResults([], query);
			} else {
				const totalExos = results.reduce((sum, t) => sum + (t.children ? t.children.reduce((s, c) => s + (c.children ? c.children.length : 0), 0) : 0), 0);
				banqueProvider.setSearchResults(results, query);
				BanqueExoShow.log(`[SEARCH] Found ${totalExos} result(s) for: "${query}"`);
			}
			vscode.commands.executeCommand('banque.refresh');

			// After refresh, expand themes and chapters using reveal() API
			if (results && results.length > 0) {
				await banqueProvider.onSearchComplete(banqueTreeView, results);
			}
		}
	});

	// Alternative search handler for WebView search bar
	let banque_search_webview = vscode.commands.registerCommand('banque.search.fromWebview', async function (query) {
		console.log('[SEARCH] WebView search for:', query);

		// Always clear first to ensure fresh results
		banqueProvider.clearSearchResults();

		if (query.trim() === '') {
			// Clear search and collapse tree
			BanqueExoShow.log('[SEARCH] Search cleared from WebView');
			vscode.commands.executeCommand('banque.refresh');
			// Collapse the tree after clearing
			vscode.commands.executeCommand('list.collapseAll');
			// Clear the no-results message
			banqueSearchViewProvider.clearNoResults();
		} else {
			// Perform search
			const results = banqueProvider.searchExercises(query);
			if (results.length === 0) {
				BanqueExoShow.log(`[SEARCH] No results for: "${query}"`);
				banqueProvider.setSearchResults([], query);
				// Send message to WebView to show "no results" message
				banqueSearchViewProvider.showNoResults();
				// Focus tree view, then collapse with delay
				vscode.commands.executeCommand('workbench.view.extension.banque-exercices');
				setTimeout(() => {
					vscode.commands.executeCommand('list.collapseAll');
				}, 100);
			} else {
				// Found results - calculate counts and show message
				const counts = countSearchResults(results);
				const msg = `${counts.exercises} exercices trouvés dans ${counts.chapters} chapitres et ${counts.themes} thèmes`;

				banqueProvider.setSearchResults(results, query);
				banqueSearchViewProvider.showResultsMessage(msg);
				BanqueExoShow.log(`[SEARCH] Found ${counts.exercises} result(s) for: "${query}"`);
			}
			vscode.commands.executeCommand('banque.refresh');

			// After refresh, expand themes and chapters using reveal() API
			if (results && results.length > 0) {
				await banqueProvider.onSearchComplete(banqueTreeView, results);
			}
		}
	});

	let banque_search_clear = vscode.commands.registerCommand('banque.search.clear', function () {
		banqueProvider.clearSearchResults();
		vscode.commands.executeCommand('banque.refresh');
		BanqueExoShow.log('[SEARCH] Search cleared');
	});

	// FUNCTIONS OF VIEW - TITLE //
	// Banque tree commands are now registered in ./commands/banqueTreeCommands.js
	registerBanqueTreeCommands(context, { banqueProvider });

	// Banque item commands are now registered in ./commands/banqueItemCommands.js
	registerBanqueItemCommands(context, { exoenvi, explorerCommand, styPath, programmeBalise, extensionPath: __dirname });

	// Auto-refresh banque tree view when a Recueil latex file is saved.
	const banqueAutoRefreshOnSave = vscode.workspace.onDidSaveTextDocument((document) => {
		if (document.languageId !== 'latex') {
			return;
		}
		if (typeof texPath === 'string' && texPath.length > 0) {
			const base = path.resolve(texPath);
			const saved = path.resolve(document.uri.fsPath);
			if (!saved.startsWith(base)) {
				return;
			}
		}
		vscode.commands.executeCommand('banque.refresh');
	});

	// banque.compile and banque.reveal are now registered in ./commands/banqueItemCommands.js

	// COMMANDS AT LAUNCH //
	// update_graphics_path();

	// command to build a QCM for a given chapter
	let test = vscode.commands.registerCommand('flash.test', function () {
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}
		// get the file path
		const cours = editor.document.fileName;
		const coursDir = path.dirname(cours);
		// write the test file
		const template = __dirname + '/templates/source.tex';
		// make directory QCM if not existent 
		// if (!fs.existsSync(coursDir + '/QCM')) {
		// 	fs.mkdirSync(coursDir + '/QCM');
		// }
		//  get theme letter and chapter number
		var theme = coursDir.substring(0,coursDir.lastIndexOf('/'));
		var theme = theme.substring(theme.lastIndexOf('/')+2,theme.lastIndexOf('/')+3);
		var chapter =  coursDir.substring(coursDir.lastIndexOf('/')+2,coursDir.lastIndexOf('/')+3);
		// vscode.window.showInformationMessage(theme + '-' + chapter);
		// destination folder
		var destination = '/home/eb/MC-Projects/QCM-PC-' + theme + '-' + chapter;
		if (!fs.existsSync(destination)) {
			fs.mkdirSync(destination);}
		//  copy template file to another name in the same directory
		fs.cpSync('/home/eb/MC-Projects/QCM-PC', destination, { recursive: true });
		// destination file
		var destination = destination + '/source.tex';
		fs.copyFileSync(template, destination);
		
		
		// build the interro file
		// fs.writeFileSync(template, '\\input{devoir.sty}\n\\begin{document}\n\\EnteteInter{06/10/2022}{1}\n\\begin{quest}\n');
		child_process.execSync(pythonCommand + ` ${__dirname}/build_QCM.py ${cours} ${destination}`, (error, stdout, stderr) => {
			if (error) {
				console.error(`Error: ${error.message}`);
				return;
			}
			if (stderr) {
				console.error(`stderr: ${stderr}`);
				return;
			}
			console.log(`stdout: ${stdout}`);
		});
		
		fs.appendFileSync(destination, '\\AMCaddpagesto{1}\n\\end{copieexamen}\n\\end{document}');
		vscode.commands.executeCommand('flash.amc');
		vscode.commands.executeCommand('vscode.open', vscode.Uri.file(destination));

	});

	// command to compile using auto-multiple-choice
	let amc = vscode.commands.registerCommand('flash.amc', function () {
		// get the active text editor
		child_process.exec(`auto-multiple-choice`);
	});

	// command to build fiche colle
	let flash_fiche_colle = vscode.commands.registerCommand('flash.fiche_colle', function () {
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		// get the Colle date
		const nextTuesday = new Date();
		nextTuesday.setDate(nextTuesday.getDate() + ((2 + 7 - nextTuesday.getDay()) % 7));
		const nextNextTuesday = new Date(nextTuesday);
		nextNextTuesday.setDate(nextTuesday.getDate() + 7);

		const NextTuesday = nextTuesday.toLocaleDateString('fr-FR');
		const NextnextTuesday = nextNextTuesday.toLocaleDateString('fr-FR');

		// get the file path
		const colle_file = editor.document.fileName;
		const fiche_pdf = colle_file.replace('.tex', '_fiche.pdf');
		const fiche_latex = __dirname + '/templates/Fiche.tex';
		// get tmp path
		const tmp_tex = __dirname + '/tmp/Fiche_tmp_simple.tex';
		child_process.execSync(pythonCommand + ` ${__dirname}/scripts/build-fiche-colle.py ${colle_file} ${NextTuesday} ${NextnextTuesday} ${fiche_latex} ${tmp_tex}`);
		compileLatex(tmp_tex);
		// find \Count{#1} in the file and copy pdf files as many times as value of #1
		const tmp_pdf = tmp_tex.replace('.tex', '.pdf');
		const count = fs.readFileSync(colle_file).toString().match(/\\Count{(\d+)}/)[1];
		copyPdf(tmp_pdf, count);
		fs.renameSync(tmp_pdf, fiche_pdf);
		vscode.commands.executeCommand('vscode.open', vscode.Uri.file(fiche_pdf), { viewColumn: vscode.ViewColumn.Two });
		// get basename of fiche
		const basename = path.basename(fiche_pdf);
		vscode.window.showInformationMessage(`${basename} généré avec succès`);
	});

	// command to compile a selected equation to PDF
	let flash_math_pdf = vscode.commands.registerCommand('flash.math-pdf', function () {
		console.log('[math-pdf] Command triggered');
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('Aucun éditeur LaTeX actif');
			return;
		}

		const selection = editor.selection;
		const selectedText = editor.document.getText(selection);

		if (!selectedText) {
			vscode.window.showErrorMessage('Veuillez sélectionner une équation');
			return;
		}

		try {
			const timestamp = Date.now();
			const tmp_tex = `${__dirname}/tmp/math_pdf_${timestamp}.tex`;
			const tmp_pdf = tmp_tex.replace('.tex', '.pdf');
			const tmp_png = tmp_tex.replace('.tex', '.png');

			console.log(`[math-pdf] Paths: tex=${tmp_tex}`);

			const symbols_sty = path.join(__dirname, 'templates', 'symbols.sty');
			const latexContent = `\\documentclass[crop]{standalone}
\\usepackage[utf8]{inputenc}
\\usepackage{xcolor}
\\usepackage{amsmath}
\\usepackage{tikz}
\\thispagestyle{empty}
\\input{${symbols_sty}}
\\begin{document}
\\begin{tikzpicture}
\\def\\length{2cm}
\\def\\height{0.5cm}
\\def\\minipagelength{4cm}
\\clip(-\\length,-\\height) rectangle (\\length,\\height);
  \\node at (0, 0) {
  \\begin{minipage}{\\minipagelength}
	\\centering
    $
    ${selectedText}
    $
    \\end{minipage}
  };
\\end{tikzpicture}
\\end{document}`;

			fs.writeFileSync(tmp_tex, latexContent);
			console.log(`[math-pdf] LaTeX file written`);

			compileLatex(tmp_tex);
			console.log(`[math-pdf] LaTeX compilation done`);

			if (!fs.existsSync(tmp_pdf)) {
				console.log(`[math-pdf] PDF file missing!`);
				vscode.window.showErrorMessage('Erreur: PDF non créé');
				return;
			}
			console.log(`[math-pdf] PDF exists`);

			// TikZ handles fixed dimensions (7cm × 1cm)
			// Use 600 DPI and simpler conversion to avoid ImageMagick cache exhaustion
			const convertCmd = `convert -density 600 "${tmp_pdf}" -background white -alpha off -define png:color-type=2 "${tmp_png}"`;
			try {
				child_process.execSync(convertCmd, { timeout: 30000 });
				console.log(`[math-pdf] ImageMagick convert done`);
			} catch (convertError) {
				console.log(`[math-pdf] Convert error: ${convertError.message}`);
				if (convertError.killed) {
					console.log(`[math-pdf] Convert timed out after 30 seconds`);
					vscode.window.showErrorMessage('Erreur: Conversion PNG timeout (convert command too slow)');
				} else {
					vscode.window.showErrorMessage(`Erreur ImageMagick: ${convertError.message}`);
				}
				return;
			}

			// Wait for file to be written completely and verify size
			let pngSize = 0;
			for (let i = 0; i < 10; i++) {
				try {
					if (fs.existsSync(tmp_png)) {
						const stat = fs.statSync(tmp_png);
						pngSize = stat.size;
						console.log(`[math-pdf] PNG file size: ${pngSize} bytes`);
						if (pngSize > 0) {
							break;
						}
					}
				} catch (e) {}
				if (i < 9) {
					require('child_process').execSync('sleep 0.1');
				}
			}

			if (!fs.existsSync(tmp_png)) {
				console.log(`[math-pdf] PNG file missing!`);
				vscode.window.showErrorMessage('Erreur: PNG non créé');
				return;
			}
			console.log(`[math-pdf] PNG exists`);

			// Simple clipboard copy with xclip - timeout after 2 seconds
			try {
				const cmd = `/bin/bash -c 'cat "${tmp_png}" | xclip -selection clipboard -t image/png'`;
				child_process.execSync(cmd, { timeout: 2000 });
				console.log(`[math-pdf] Clipboard copy successful`);
				vscode.window.showInformationMessage('✓ Image copiée au presse-papiers');
			} catch (e) {
				console.log(`[math-pdf] Clipboard error: ${e.message}`);
				vscode.window.showInformationMessage('✓ Image générée (presse-papiers non disponible)');
			}

			console.log(`[math-pdf] Command completed successfully`);
		} catch (error) {
			console.log(`[math-pdf] FATAL ERROR: ${error.message}`);
			console.log(`[math-pdf] Stack: ${error.stack}`);
			vscode.window.showErrorMessage(`Erreur: ${error.message}`);
		}
	});

	// command to see the soluce version of tex file
	let flash_view_soluce = vscode.commands.registerCommand('flash.view_soluce', function () {
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}
		// get the file path
		const latex = editor.document.fileName;
		// get the pdf soluce file name 
		const soluce = latex.replace('.tex', '_soluce.pdf');
		// open the soluce pdf in vscode in the right panel
		vscode.commands.executeCommand('vscode.open', vscode.Uri.file(soluce), { viewColumn: vscode.ViewColumn.Two });
	});

	let flash_build_student = vscode.commands.registerCommand('flash.build_student', async function () {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('Compiler version étudiant : aucun fichier actif.');
			return;
		}

		const latex = editor.document.fileName;
		if (!latex.toLowerCase().endsWith('.tex')) {
			vscode.window.showErrorMessage('Compiler version étudiant : ouvrez un fichier .tex.');
			return;
		}

		await editor.document.save();

		const directory = path.dirname(latex);
		const basename = path.basename(latex, '.tex');
		const script = '/home/eb/Dropbox/.latex/Commands/build-student-bis.sh';

		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: 'Compilation de la version étudiant',
			cancellable: false
		}, () => new Promise((resolve) => {
			child_process.execFile('/bin/bash', [script, directory, basename], { cwd: directory, timeout: 600000 }, async (error, stdout, stderr) => {
				const output = [stdout, stderr].filter(Boolean).join('\n').trim();
				if (output) {
					outputChannel.appendLine(output);
				}

				if (error) {
					outputChannel.show(true);
					vscode.window.showErrorMessage(`Compilation étudiant échouée : ${stderr || error.message}`);
					resolve();
					return;
				}

				const studentPdf = latex.replace(/\.tex$/, '_student.pdf');
				const studentTex = latex.replace(/\.tex$/, '_student.tex');
				const studentDocument = await vscode.workspace.openTextDocument(studentTex);
				await vscode.window.showTextDocument(studentDocument);
				await vscode.commands.executeCommand('latex-workshop.build');

				if (!fs.existsSync(studentPdf)) {
					vscode.window.showErrorMessage(`Compilation étudiant : PDF absent (${studentPdf}).`);
					resolve();
					return;
				}

				const temporaryPdf = `${studentPdf}.compressed.tmp`;
				child_process.execFile('gs', [
					'-sDEVICE=pdfwrite',
					'-dCompatibilityLevel=1.7',
					'-dPDFSETTINGS=/ebook',
					'-dNOPAUSE',
					'-dQUIET',
					'-dBATCH',
					`-sOutputFile=${temporaryPdf}`,
					studentPdf
				], { timeout: 600000 }, (compressionError, compressionStdout, compressionStderr) => {
					if (compressionError) {
						outputChannel.appendLine(compressionStdout || '');
						outputChannel.appendLine(compressionStderr || '');
						outputChannel.show(true);
						vscode.window.showErrorMessage(`Compression étudiant échouée : ${compressionStderr || compressionError.message}`);
						resolve();
						return;
					}

					fs.renameSync(temporaryPdf, studentPdf);
					for (const suffix of [
						'.tex', '.aux', '.log', '.out', '.gz', '.toc', '.synctex.gz',
						'.maf', '.mtc', '.mtc0', '.mtc1', '.bcf', '.run.xml'
					]) {
						const auxiliary = studentTex.replace(/\.tex$/, suffix);
						if (fs.existsSync(auxiliary)) {
							fs.unlinkSync(auxiliary);
						}
					}

					vscode.window.showInformationMessage(`Version étudiant créée : ${path.basename(studentPdf)}`);
					vscode.commands.executeCommand('vscode.open', vscode.Uri.file(studentPdf), { viewColumn: vscode.ViewColumn.Two });
					resolve();
				});
			});
		}));
	});

	// command to build soluce for latex file
	let flash_soluce = vscode.commands.registerCommand('flash.soluce', function () {
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}
		// get the file path
		const latex = editor.document.fileName;
		if (!latex.toLowerCase().endsWith('.tex')) {
			vscode.window.showErrorMessage('Compiler soluce : ouvrez un fichier .tex.');
			return;
		}
		// get current day as a string in yyyy-mm-dd format
		const today = new Date().toISOString().slice(0, 10);
		// copy file to file_soluce.tex
		const corrige = latex.replace('.tex', '_soluce.tex');
		// fs.copyFileSync(latex, corrige);
		// apply $HOME/Dropbox/.latex/Commands/build-soluce.py
		try {
			child_process.execFileSync(pythonCommand, [path.join(__dirname, 'build-soluce.py'), latex, today]);
		} catch (error) {
			const stderr = error.stderr ? error.stderr.toString().trim() : '';
			vscode.window.showErrorMessage(`Compiler soluce : ${stderr || error.message}`);
			return;
		}
		// build using latex-workshop
		// child_process.execSync(`pdflatex ${corrige}`, () => {});
		// define magic comment for root file
		const latex_magic = `% !TEX root = ${corrige}\n`;
		// add latex_magic as first line of the file
		var editorText = editor.document.getText();
		if (editorText.includes(`% !TEX root `)) {
			editor.edit(editBuilder => {
				editBuilder.delete(new vscode.Range(new vscode.Position(0, 0), new vscode.Position(1, 0)));
				editBuilder.insert(new vscode.Position(0, 0), latex_magic);
			}).then(() => {
				// run latex-workshop build command
				vscode.commands.executeCommand('latex-workshop.build').then(() => {
					// clean all auxiliary files
					// vscode.commands.executeCommand('latex-workshop.clean');
					// open the soluce pdf in vscode	
					vscode.commands.executeCommand('latex-workshop.tab');
					// remove latex command
					editor.edit(editBuilder => {
						editBuilder.delete(new vscode.Range(new vscode.Position(0, 0), new vscode.Position(1, 0)));
					});
					// remove all auxiliary files like .aux, .log, .out, .synctex.gz
					const files = ['.synctex.gz','.tex'];
					files.forEach(file => {
						const auxFile = corrige.replace('.tex', file);
						if (fs.existsSync(auxFile)) {
							fs.unlinkSync(auxFile);
						}
					});
					// save the file
					editor.document.save();
				});
			});
		} else {
			editor.edit(editBuilder => {
				editBuilder.insert(new vscode.Position(0, 0), latex_magic);
			}).then(() => {
				// run latex-workshop build command
				vscode.commands.executeCommand('latex-workshop.build').then(() => {
					// clean all auxiliary files
					// vscode.commands.executeCommand('latex-workshop.clean');
					// open the soluce pdf in vscode	
					vscode.commands.executeCommand('latex-workshop.tab').then(() => {
						// remove latex command
						editor.edit(editBuilder => {
							editBuilder.delete(new vscode.Range(new vscode.Position(0, 0), new vscode.Position(1, 0)));
						});
						// remove all auxiliary files like .aux, .log, .out, .synctex.gz
						// const files = ['.synctex.gz','.tex'];
						const files = ['.tex'];
						files.forEach(file => {
							const auxFile = corrige.replace('.tex', file);
							if (fs.existsSync
							(auxFile)) {
								fs.unlinkSync(auxFile);
							}
						});
						// save the file
						editor.document.save();
					});
				});
			});
		}
	});

	// command to build soluce for latex file
	vscode.commands.registerCommand('flash.soluce_only', function () {
		// get the active text editor
		let editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}
		// get the file path
		const latex = editor.document.fileName;
		// get current day as a string in yyyy-mm-dd format
		const today = new Date().toISOString().slice(0, 10);
		// copy file to file_soluce.tex
		const corrige = latex.replace('.tex', '_soluce_only.tex');
		// fs.copyFileSync(latex, corrige);
		// apply $HOME/Dropbox/.latex/Commands/build-soluce.py
		child_process.execSync(pythonCommand + ` ${__dirname}/build-soluce_only.py ${latex} ${today}`, () => {
		});
		// build using latex-workshop
		// child_process.execSync(`pdflatex ${corrige}`, () => {});
		// define magic comment for root file
		const latex_magic = `% !TEX root = ${corrige}\n`;
		// add latex_magic as first line of the file
		var editorText = editor.document.getText();
		if (editorText.includes(`% !TEX root `)) {
			editor.edit(editBuilder => {
				editBuilder.delete(new vscode.Range(new vscode.Position(0, 0), new vscode.Position(1, 0)));
				editBuilder.insert(new vscode.Position(0, 0), latex_magic);
			}).then(() => {
				// run latex-workshop build command
				vscode.commands.executeCommand('latex-workshop.build').then(() => {
					// clean all auxiliary files
					// vscode.commands.executeCommand('latex-workshop.clean');
					// open the soluce pdf in vscode	
					vscode.commands.executeCommand('latex-workshop.tab');
					// remove latex command
					editor.edit(editBuilder => {
						editBuilder.delete(new vscode.Range(new vscode.Position(0, 0), new vscode.Position(1, 0)));
					});
					// remove all auxiliary files like .aux, .log, .out, .synctex.gz
					const files = ['.synctex.gz','.tex'];
					files.forEach(file => {
						const auxFile = corrige.replace('.tex', file);
						if (fs.existsSync(auxFile)) {
							fs.unlinkSync(auxFile);
						}
					});
					// save the file
					editor.document.save();
				});
			});
		} else {
			editor.edit(editBuilder => {
				editBuilder.insert(new vscode.Position(0, 0), latex_magic);
			}).then(() => {
				// run latex-workshop build command
				vscode.commands.executeCommand('latex-workshop.build').then(() => {
					// clean all auxiliary files
					// vscode.commands.executeCommand('latex-workshop.clean');
					// open the soluce pdf in vscode	
					vscode.commands.executeCommand('latex-workshop.tab').then(() => {
						// remove latex command
						editor.edit(editBuilder => {
							editBuilder.delete(new vscode.Range(new vscode.Position(0, 0), new vscode.Position(1, 0)));
						});
						// remove all auxiliary files like .aux, .log, .out, .synctex.gz
						// const files = ['.synctex.gz','.tex'];
						const files = ['.tex'];
						files.forEach(file => {
							const auxFile = corrige.replace('.tex', file);
							if (fs.existsSync
							(auxFile)) {
								fs.unlinkSync(auxFile);
							}
						});
						// save the file
						editor.document.save();
					});
				});
			});
		}
	});
	
	// now push these functions to the context
	context.subscriptions.push(go);
	// context.subscriptions.push(fetch);
	// context.subscriptions.push(upload);
	// context.subscriptions.push(build);
	context.subscriptions.push(send);
	context.subscriptions.push(test);
	context.subscriptions.push(amc);
	context.subscriptions.push(suggestions_refresh);
	context.subscriptions.push(compile_bilan_DS);
	context.subscriptions.push(flash_soluce);
	context.subscriptions.push(flash_build_student);
	// context.subscriptions.push(flash_amc);
	context.subscriptions.push(flash_fiche_colle);
	context.subscriptions.push(flash_view_soluce);
	context.subscriptions.push(flash_math_pdf);
	context.subscriptions.push(colle_qcours);
	context.subscriptions.push(banqueAutoRefreshOnSave);
	context.subscriptions.push(banque_sort);
	context.subscriptions.push(banque_search);
	context.subscriptions.push(banque_search_clear);
	// context.subscriptions.push(convert);
	// context.subscriptions.push(flash_soluce_only);

	// call here all commands necessary at launch
	programme_colle.refresh();


}

// This method is called when your extension is deactivated
function deactivate() {}

	
// export modules
module.exports = {
	activate,
	deactivate
}


// WORK IN PROGRESS //

	// // command in the explorer context menu to convert pdf to latex	
	// let convert = vscode.commands.registerCommand('mathpix-pdf.convert', function (uri) {
	// 	// The code you place here will be executed every time your command is executed
	// 	const fileName = path.basename(uri.toString());
	// 	const fileDirectory = path.dirname(uri.toString().replace("file://", ""));
		
	// 	// Prompt the user for the pages range
	// 	vscode.window.showInputBox({ placeHolder: 'Enter the pages range (e.g. 1, 1-5, or 2-end)' }).then(range => {
	// 		if (range) {
	// 			vscode.window.showQuickPick(texArchives, { placeHolder: 'Enter the tex archive to store the exercise (e.g. dynapoint.tex)' }).then(texFile => {
	// 				if (texFile) {
	// 					// Run the bash program on the active file
	// 					// vscode.window.showInformationMessage(`Converting pages ${range} of ${fileName} to latex...`);
	// 					// decode the string
	// 					const pageRange = range.split('-');
	// 					const startPage = pageRange[0];
	// 					const endPage = pageRange[1] || 'end';

	// 					// Read the PDF file using a library like pdfjs-dist

	// 					const fileData = fs.readFileSync(`${fileDirectory}/${fileName}`);
	// 					const loadingTask = pdfjsLib.getDocument(fileData);

	// 					loadingTask.promise.then((pdf) => {
	// 						const totalPages = pdf.numPages;

	// 						// Calculate the actual page numbers based on the range
	// 						const startPageNumber = parseInt(startPage);
	// 						const endPageNumber = endPage === 'end' ? totalPages : parseInt(endPage);

	// 						// Validate the page numbers
	// 						if (startPageNumber <= 0 || startPageNumber > totalPages || endPageNumber <= 0 || endPageNumber > totalPages || startPageNumber > endPageNumber) {
	// 							vscode.window.showErrorMessage('Invalid page range');
	// 							return;
	// 						}

	// 						// Extract the pages using pdfjs-dist
	// 						const pagesToExtract = [];
	// 						for (let i = startPageNumber; i <= endPageNumber; i++) {
	// 							pagesToExtract.push(i);
	// 						}

	// 						const writer = new pdfWriter.PDFWriter();

	// 						const outputFile = `${fileDirectory}/file_to_convert.pdf`;
	// 						const outputStream = fs.createWriteStream(outputFile);

	// 						pdf.copyPagesInto(pagesToExtract, writer);
	// 						writer.pipe(outputStream);
	// 						writer.end();

	// 						vscode.window.showInformationMessage(`Pages ${startPage}-${endPage} extracted successfully`);
	// 					}).catch((error) => {
	// 						vscode.window.showErrorMessage(`Error: ${error.message}`);
	// 					});
	// 					// child_process.execSync(decodeURI(`pdftk ${fileDirectory}/${fileName} cat ${range} output "${fileDirectory}/file_to_convert.pdf"`));
	// 					// const commande = decodeURI(__dirname + `/mathpix_pdf_to_latex.sh ${fileName} ${fileDirectory} "${texPath}${texFile}" ${range}`, 'utf-8'); 
	// 					// vscode.window.showInformationMessage(commande);
	// 					// child_process.execSync(commande, (error, stdout, stderr) => {
	// 					// 	if (error) {
	// 					// 		// Display an error message if the bash program encounters an error
	// 					// 		vscode.window.showErrorMessage(`Error: ${error.message} | ${stderr}`);
	// 					// 		return;
	// 					// 	}
	// 					// });
	// 					// child_process.exec(decodeURI(mathpixCommand + ` convert ${fileDirectory}/file_to_convert.pdf ${fileDirectory}/file_to_convert.tex`), (error, stderr) => {
	// 					// 	if (error) {
	// 					// 		// Display an error message if the bash program encounters an error
	// 					// 		vscode.window.showErrorMessage(`Error: ${error.message} | ${stderr}`);
	// 					// 		return;
	// 					// 	}
	// 					// });
	// 				}
	// 			});
	// 		}
	// 	});
	// });