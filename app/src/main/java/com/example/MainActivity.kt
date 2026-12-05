package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.CameraScannerScreen
import com.example.ui.screens.FoodDatabaseSearchScreen
import com.example.ui.screens.PersonalListsScreen
import com.example.ui.screens.ScanFoodScreen
import com.example.ui.theme.EscanearAlimentoTheme
import com.example.ui.viewmodel.ScanViewModel

object AppRoutes {
    const val ROUTE_SCAN = "scan_food"
    const val ROUTE_CAMERA = "camera_scanner"
    const val ROUTE_AUTH = "auth"
    const val ROUTE_LISTS = "personal_lists"
    const val ROUTE_FOOD_DB = "food_databases"
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            EscanearAlimentoTheme {
                val navController = rememberNavController()
                val scanViewModel: ScanViewModel = viewModel()

                NavHost(
                    navController = navController,
                    startDestination = AppRoutes.ROUTE_SCAN
                ) {
                    composable(AppRoutes.ROUTE_SCAN) {
                        ScanFoodScreen(
                            viewModel = scanViewModel,
                            onNavigateToCamera = { navController.navigate(AppRoutes.ROUTE_CAMERA) },
                            onNavigateToAuth = { navController.navigate(AppRoutes.ROUTE_AUTH) },
                            onNavigateToLists = { navController.navigate(AppRoutes.ROUTE_LISTS) },
                            onNavigateToFoodDb = { navController.navigate(AppRoutes.ROUTE_FOOD_DB) }
                        )
                    }
                    composable(AppRoutes.ROUTE_CAMERA) {
                        CameraScannerScreen(
                            onPhotoCaptured = { uri -> scanViewModel.processScannedPhoto(uri) },
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable(AppRoutes.ROUTE_AUTH) {
                        AuthScreen(
                            viewModel = scanViewModel,
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable(AppRoutes.ROUTE_LISTS) {
                        PersonalListsScreen(
                            viewModel = scanViewModel,
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable(AppRoutes.ROUTE_FOOD_DB) {
                        FoodDatabaseSearchScreen(
                            viewModel = scanViewModel,
                            onBack = { navController.popBackStack() }
                        )
                    }
                }
            }
        }
    }
}
