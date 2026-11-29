
var map_x = 690 * global.gui_w;
var map_y = 818 * global.gui_w;
var map_w = 540 * global.gui_w;
var map_h = 180 * global.gui_w;
var x_ratio = map_w / room_width;
var y_ratio = map_h / room_height;
var mp_sprite_size = sprite_get_width(spr_map_planet) - 10;
var planet_map_ratio = ds_map_find_value(global.game_data_map,"planet_map_ratio");
var view_width = ds_map_find_value(global.game_data_map,"view_width");


with obj_cube_2
{
    var s_scale = (size * x_ratio*planet_map_ratio)/mp_sprite_size;
  
    draw_sprite_ext(spr_map_planet,team,map_x + x * x_ratio, map_y + y * y_ratio,s_scale,s_scale,0,c_white,1);
    //determine_color(self.id)
    
    //draw_circle_colour(map_x + x * x_ratio, map_y + y * y_ratio,(size/2)* x_ratio,my_col,my_col,false);   
    
    }

with obj_man_2
{
    determine_color(self.id)
    var rec_x1 = map_x + x*x_ratio - (view_width/2) * x_ratio;
    var rec_y1 = map_y + y*y_ratio - (360) * y_ratio;
    var rec_w = view_width * x_ratio;
    var rec_h = 720 * y_ratio; 
    var rec_x2 = rec_x1 + rec_w;
    var rec_y2 = rec_y1 + rec_h;
    
    
    if rec_x1 < map_x { rec_x1 = map_x }
    if rec_x2 > map_x + map_w { rec_x2 = map_x + map_w }
    if rec_y1 < map_y { rec_y1 = map_y }
    if rec_y2 > map_y + map_h { rec_y2 = map_y + map_h }
    
    draw_rectangle_colour(rec_x1,rec_y1,rec_x2,rec_y2,my_col,my_col,my_col,my_col,true);

}

with obj_u_ship_01
{
    var ship_x = map_x + x * x_ratio;
    var ship_y = map_y + y * y_ratio;

    if ship_x > map_x && ship_x < map_x + map_w && ship_y > map_y && ship_y < map_y + map_h
    {
        draw_sprite(spr_map_ship,team - 1,ship_x,ship_y);
        //determine_color(self.id)
        //draw_circle_colour(ship_x, ship_y ,3,my_col,my_col,true);
    }   
}

if global.mode = "spectator"
{
    var rec_x1 = map_x + spectator_x*x_ratio;
    var rec_y1 = map_y + spectator_y*y_ratio;
    var rec_w = (view_wview[2]) * x_ratio;
    var rec_h = (view_hview[2]) * y_ratio*2/3; 
    var rec_x2 = rec_x1 + rec_w;
    var rec_y2 = rec_y1 + rec_h;    
    my_col = c_white;
     
    draw_rectangle_colour(rec_x1,rec_y1,rec_x2,rec_y2,my_col,my_col,my_col,my_col,true);
    
}