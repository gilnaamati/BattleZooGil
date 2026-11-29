var grid = global.building_grid;


with argument0
{


    draw_set_color(c_white);
    draw_set_font(DD_10);
    
    draw_set_halign(fa_right);
    
    draw_text(tx1,ty,ds_vlookup(grid,"menu_place","1","energy_cost"));
    
    draw_text(tx1,ty + tym,ds_vlookup(grid,"menu_place","2","energy_cost"));
    
    draw_text(tx1,ty + tym*2,ds_vlookup(grid,"menu_place","3","energy_cost"));
    
    draw_text(tx1,ty + tym*3,ds_vlookup(grid,"menu_place","4","energy_cost"));
    
    draw_text(tx1,ty + tym*4,ds_vlookup(grid,"menu_place","5","energy_cost"));
    
    draw_text(tx1,ty + tym*5,ds_vlookup(grid,"menu_place","6","energy_cost"));
    
    draw_set_halign(fa_left);  
    
    draw_text(tx2,ty,ds_vlookup(grid,"menu_place","1","energy_cost"));
    
    draw_text(tx2,ty + tym,ds_vlookup(grid,"menu_place","2","energy_cost"));
    
    draw_text(tx2,ty + tym*2,ds_vlookup(grid,"menu_place","3","energy_cost"));
    
    draw_text(tx2,ty + tym*3,ds_vlookup(grid,"menu_place","4","energy_cost"));
    
    draw_text(tx2,ty + tym*4,ds_vlookup(grid,"menu_place","5","energy_cost"));
    
    draw_text(tx2,ty + tym*5,ds_vlookup(grid,"menu_place","6","energy_cost"));

    
    var c = global.ui_green;
    draw_set_halign(fa_right);
    draw_text_transformed_colour(tx1,tyu,ds_vlookup(grid,"menu_place","1","supply_add"),1,1,0,c,c,c,c,1);
    
    draw_set_halign(fa_left);
    draw_text_transformed_colour(tx2,tyu,ds_vlookup(grid,"menu_place","1","supply_add"),1,1,0,c,c,c,c,1);
    
    var c = global.ui_red;
    draw_set_halign(fa_right);
    draw_text_transformed_colour(tx1,tyu+tym,string(abs(real(ds_vlookup(grid,"menu_place","2","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx1,tyu+tym*2,string(abs(real(ds_vlookup(grid,"menu_place","3","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx1,tyu+tym*3,string(abs(real(ds_vlookup(grid,"menu_place","4","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx1,tyu+tym*4,string(abs(real(ds_vlookup(grid,"menu_place","5","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx1,tyu+tym*5,string(abs(real(ds_vlookup(grid,"menu_place","6","supply_add")))),1,1,0,c,c,c,c,1);
    
    draw_set_halign(fa_left);  
    draw_text_transformed_colour(tx2,tyu+tym,string(abs(real(ds_vlookup(grid,"menu_place","2","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx2,tyu+tym*2,string(abs(real(ds_vlookup(grid,"menu_place","3","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx2,tyu+tym*3,string(abs(real(ds_vlookup(grid,"menu_place","4","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx2,tyu+tym*4,string(abs(real(ds_vlookup(grid,"menu_place","5","supply_add")))),1,1,0,c,c,c,c,1);
    draw_text_transformed_colour(tx2,tyu+tym*5,string(abs(real(ds_vlookup(grid,"menu_place","6","supply_add")))),1,1,0,c,c,c,c,1);
    

}