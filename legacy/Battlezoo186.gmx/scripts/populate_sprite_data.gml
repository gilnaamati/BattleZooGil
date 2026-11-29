var grid = argument0;

var grid_h = ds_grid_height(grid);
var grid_w = ds_grid_width(grid);

var sprite_column = ds_grid_value_x(grid,0,0,grid_w,0,"sprite");
var name_column = ds_grid_value_x(grid,0,0,grid_w,0,"name");

for (var i = 1; i < grid_h; i++)
{
    var name = ds_grid_get(grid,name_column,i);
    var sprite = ds_map_find_value(global.sprite_map,name);
    ds_grid_set(grid,sprite_column,i,sprite);

}